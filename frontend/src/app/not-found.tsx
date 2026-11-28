import Link from 'next/link';
import { connection } from 'next/server';
import { BAGLANTI } from '../shared/liste/liste-parcalari';

// Bulunamadı sayfası. İstek anında çizilir: içerik güvenliği politikasının tek kullanımlık değeri
// isteğe göre üretilir ve çatı onu yalnız istek anında çizilen sayfanın betiklerine koyabilir
// (TS-010 Yapı 14); durağan çizilen çatı sayfası değeri taşımadığı için politika altında bozulurdu.
export default async function BulunamadiSayfasi() {
  await connection();
  return (
    <main id="ana-icerik" className="mx-auto flex max-w-2xl flex-col gap-4 p-8">
      <h1 className="text-3xl font-bold">Sayfa bulunamadı</h1>
      <p>Aradığınız sayfa yok ya da taşınmış.</p>
      <p>
        <Link href="/" className={BAGLANTI}>
          Ana sayfaya dön
        </Link>
      </p>
    </main>
  );
}
