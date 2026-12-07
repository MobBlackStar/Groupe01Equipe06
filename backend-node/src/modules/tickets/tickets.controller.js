// 💡 Concept & Analogie : Contrôleur gérant les scans de tickets et les saisies manuelles transmises par les commerçants.
// 🔄 Comparaison React / Flutter : Point de terminaison appelé par `MerchantScanPage.jsx` sous React et `scanner_screen.dart` sous Flutter.
// 🎯 À retenir pour la soutenance : "Ce contrôleur injecte le merchantId vérifié par le token Firebase et transmet la demande au service transactionnel."
// Module : Cryptographie & Retrait de Commandes

import { ticketsService, renderQrImageBuffer } from './tickets.service.js';
import { AppError } from '../../utils/AppError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export const ticketsController = {
  getQrImage: asyncHandler(async (req, res) => {
    const payload = typeof req.query?.payload === 'string' ? req.query.payload.trim() : '';
    if (!payload || payload.length > 512) {
      throw new AppError('Paramètre payload manquant ou invalide', 400, 'INVALID_QR_PAYLOAD');
    }
    const pngBuffer = await renderQrImageBuffer(payload);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(pngBuffer);
  }),

  scanTicket: asyncHandler(async (req, res) => {
    const result = await ticketsService.scanTicket(req.merchant?.id || req.user.uid, req.body.qrPayload);
    res.json(result);
  }),

  redeemCode: asyncHandler(async (req, res) => {
    const result = await ticketsService.redeemCode(
      req.merchant?.id || req.user.uid,
      req.body.orderCode,
      req.body.code6
    );
    res.json(result);
  }),
};
