// 💡 Concept & Analogie : Contrôle de gestion et audit des profils utilisateurs par l'administration centrale.
// 🔄 Comparaison React / Flutter : Valide les endpoints PATCH et DELETE /api/v1/admin/users/:uid appelés par AdminUsersPage.
// 🎯 À retenir pour la soutenance : "Toute modification ou suppression d'utilisateur est consignée dans admin_audit et les comptes administrateurs sont protégés contre l'auto-suppression et l'altération."

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 = '';

const { db } = await import('../src/config/firebase.js');
const { adminService } = await import('../src/modules/admin/admin.service.js');
const { updateUserDataSchema } = await import('../src/modules/admin/admin.schemas.js');
const { ROLES, FILIERES } = await import('../../shared/constants.js');

describe('Gestion Administrateur des Utilisateurs (Modifier & Supprimer)', () => {
  const adminUid = 'admin-test-operator';

  test('Validation Zod de updateUserDataSchema', () => {
    // Cas valides
    const valid = updateUserDataSchema.parse({
      displayName: 'Yassine Trabelsi',
      phone: '+21698123456',
      filiereId: FILIERES.EBUSINESS_3A,
      role: ROLES.STUDENT,
    });
    assert.equal(valid.displayName, 'Yassine Trabelsi');
    assert.equal(valid.role, ROLES.STUDENT);

    // Nom trop court (< 2 caractères)
    assert.throws(() => {
      updateUserDataSchema.parse({ displayName: 'A' });
    });

    // Rôle invalide
    assert.throws(() => {
      updateUserDataSchema.parse({ role: 'SUPERUSER' });
    });
  });

  test('adminService.updateUser modifie le nom, téléphone, filière et rôle', async () => {
    const targetUid = 'user-to-edit-01';
    await db.collection('users').doc(targetUid).set({
      uid: targetUid,
      email: 'etudiant.edit@essect.u-tunis.tn',
      displayName: 'Ancien Nom',
      phone: '+21698000000',
      role: ROLES.STUDENT,
      filiereId: FILIERES.FINANCE,
      status: 'ACTIVE',
    });

    const result = await adminService.updateUser(
      targetUid,
      {
        displayName: 'Nouveau Nom Étudiant',
        phone: '+21698111222',
        filiereId: FILIERES.EBUSINESS_3A,
        role: ROLES.STUDENT,
      },
      adminUid
    );

    assert.equal(result.user.displayName, 'Nouveau Nom Étudiant');
    assert.equal(result.user.phone, '+21698111222');
    assert.equal(result.user.filiereId, FILIERES.EBUSINESS_3A);

    const doc = await db.collection('users').doc(targetUid).get();
    assert.equal(doc.data().displayName, 'Nouveau Nom Étudiant');
  });

  test('adminService.updateUser refuse la modification de soi-même (403 FORBIDDEN)', async () => {
    await db.collection('users').doc(adminUid).set({
      uid: adminUid,
      email: 'admin.operator@campussave.tn',
      displayName: 'Admin Operator',
      role: ROLES.ADMIN,
    });

    await assert.rejects(
      () => adminService.updateUser(adminUid, { displayName: 'Hacked Name' }, adminUid),
      (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
    );
  });

  test('adminService.updateUser refuse la modification du compte admin@campussave.tn (403 FORBIDDEN)', async () => {
    const mainAdminUid = 'admin-root-main';
    await db.collection('users').doc(mainAdminUid).set({
      uid: mainAdminUid,
      email: 'admin@campussave.tn',
      displayName: 'CampusSave Root Admin',
      role: ROLES.ADMIN,
    });

    await assert.rejects(
      () => adminService.updateUser(mainAdminUid, { role: ROLES.STUDENT }, adminUid),
      (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
    );
  });

  test('adminService.deleteUser supprime un utilisateur régulier et inscrit un audit', async () => {
    const targetUid = 'user-to-delete-01';
    await db.collection('users').doc(targetUid).set({
      uid: targetUid,
      email: 'delete.me@essect.u-tunis.tn',
      displayName: 'À Supprimer',
      role: ROLES.STUDENT,
    });

    const res = await adminService.deleteUser(targetUid, adminUid);
    assert.equal(res.ok, true);
    assert.equal(res.deletedUid, targetUid);

    const doc = await db.collection('users').doc(targetUid).get();
    assert.equal(doc.exists, false);

    const auditSnap = await db.collection('admin_audit')
      .where('action', '==', 'USER_DELETED')
      .where('targetId', '==', targetUid)
      .get();
    assert.equal(auditSnap.empty, false);
  });

  test('adminService.deleteUser supprime en cascade le commerce rattaché et marque ses offres DELETED', async () => {
    const merchUid = 'merch-cascade-del-01';
    const storeId = 'store-cascade-del-01';
    await db.collection('users').doc(merchUid).set({
      uid: merchUid,
      email: 'cascade.merchant@essect.u-tunis.tn',
      displayName: 'Commerçant Cascade',
      role: ROLES.MERCHANT,
      merchantId: storeId,
    });
    await db.collection('merchants').doc(storeId).set({
      id: storeId,
      ownerUid: merchUid,
      name: 'Boutique À Supprimer',
      status: 'APPROVED',
    });
    await db.collection('offers').doc('offer-cascade-01').set({
      id: 'offer-cascade-01',
      merchantId: storeId,
      title: 'Baguette Test',
      status: 'ACTIVE',
    });

    const res = await adminService.deleteUser(merchUid, adminUid);
    assert.equal(res.ok, true);
    assert.ok(res.deletedMerchants.includes(storeId));
    assert.equal((await db.collection('users').doc(merchUid).get()).exists, false);
    assert.equal((await db.collection('merchants').doc(storeId).get()).exists, false);
    assert.equal((await db.collection('offers').doc('offer-cascade-01').get()).data().status, 'DELETED');
  });

  test('adminService.deleteUser refuse la suppression de soi-même (403 FORBIDDEN)', async () => {
    await assert.rejects(
      () => adminService.deleteUser(adminUid, adminUid),
      (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
    );
  });

  test('adminService.deleteUser refuse la suppression de admin@campussave.tn (403 FORBIDDEN)', async () => {
    const mainAdminUid = 'admin-root-protected';
    await db.collection('users').doc(mainAdminUid).set({
      uid: mainAdminUid,
      email: 'admin@campussave.tn',
      displayName: 'Protected Admin',
      role: ROLES.ADMIN,
    });

    await assert.rejects(
      () => adminService.deleteUser(mainAdminUid, adminUid),
      (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
    );
  });

  test('adminService.deleteUser purge aussi Auth par email (UID différent) et listUsers inclut les docs sans createdAt', async () => {
    const { auth: fbAuth } = await import('../src/config/firebase.js');
    const docUid = 'user-no-createdat-01';
    const mismatchAuthUid = 'firebase-auth-different-uid';
    const targetEmail = 'mismatch.delete@essect.u-tunis.tn';

    await db.collection('users').doc(docUid).set({
      uid: docUid,
      email: targetEmail,
      displayName: 'Sans Date Création',
      role: ROLES.STUDENT,
      status: 'ACTIVE',
    });
    fbAuth._memoryAuthRecords.set(mismatchAuthUid, { uid: mismatchAuthUid, email: targetEmail });

    const listedBefore = await adminService.listUsers();
    assert.ok(listedBefore.users.some((u) => u.uid === docUid), 'listUsers doit inclure les utilisateurs sans createdAt');

    const res = await adminService.deleteUser(docUid, adminUid);
    assert.equal(res.ok, true);
    assert.equal(fbAuth._memoryAuthRecords.has(mismatchAuthUid), false, 'Firebase Auth doit être purgé par email même si UID diffère');
  });
});
