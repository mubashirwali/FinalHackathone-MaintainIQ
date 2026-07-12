const QRCode = require('qrcode');

const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || 'http://localhost:5173';

function getPublicAssetUrl(assetCode) {
  return `${PUBLIC_BASE_URL}/asset/${assetCode}`;
}

async function generateQrDataUrl(assetCode) {
  const url = getPublicAssetUrl(assetCode);
  return QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 1, width: 320 });
}

module.exports = { getPublicAssetUrl, generateQrDataUrl };
