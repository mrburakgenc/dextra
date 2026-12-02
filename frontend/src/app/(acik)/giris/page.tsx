import { GirisFormu } from '../../../features/kimlik/oturum/giris-formu';
import { GenelHata } from '../../../shared/ui/hata-iletisi';

// Parola değişince gelinen adres ?parola=degisti taşır (TS-004 "Parola değiştirme ve oturumlar
// ekranları"); not yalnız bu tam değerle çıkar, sorgudaki hiçbir metin ekrana yazılmaz.
// Çıkış sunucudaki oturumu kapatamayınca gelinen adres ?cikis=kapatilamadi taşır (KR-021); ileti
// ön yüzün tek hata kalıbıyla (KR-014) ve yalnız bu tam değerle gösterilir.
export default async function GirisSayfasi({
  searchParams,
}: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const { parola, cikis } = await searchParams;
  return (
    <main
      id="ana-icerik"
      className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-8"
    >
      <h1 className="text-3xl font-bold">Giriş</h1>
      {parola === 'degisti' && (
        <p role="status" className="font-medium">
          Parolan değişti; yeniden gir
        </p>
      )}
      <GenelHata
        ileti={
          cikis === 'kapatilamadi'
            ? 'Sunucudaki oturumun kapatılamadı; başka bir cihazdan Oturumlar sayfasında kapatabilirsin'
            : null
        }
      />
      <GirisFormu />
    </main>
  );
}
