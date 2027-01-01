import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function UpiQrCode({ upiId, upiName, amount, customQrImageUrl, size = 148 }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    if (customQrImageUrl) {
      setDataUrl(customQrImageUrl);
      return;
    }
    if (!upiId) {
      setDataUrl('');
      return;
    }

    const params = new URLSearchParams({
      pa: upiId,
      pn: upiName || 'Padosi Host',
      cu: 'INR',
      tn: 'Padosi Group Order',
    });
    if (amount && Number(amount) > 0) {
      params.set('am', Number(amount).toFixed(2));
    }
    const upiUri = `upi://pay?${params.toString()}`;

    let cancelled = false;
    QRCode.toDataURL(upiUri, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#1c1917',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [upiId, upiName, amount, customQrImageUrl, size]);

  if (!dataUrl) return null;

  return (
    <div className="inline-flex flex-col items-center rounded-2xl border border-amber-200 bg-white p-2.5 shadow-xs">
      <img
        src={dataUrl}
        alt={`UPI QR for ${upiName || upiId}`}
        style={{ width: size, height: size }}
        className="rounded-xl object-contain"
      />
      <span className="mt-1.5 text-[10px] font-semibold text-stone-600">
        {customQrImageUrl ? 'Host QR code' : amount > 0 ? `Scan to pay ₹${Number(amount).toFixed(2)}` : 'Scan with any UPI app'}
      </span>
    </div>
  );
}
