'use client';

import { useActionState, useState } from 'react';
import { Alan } from '../../../shared/ui/alan';
import { GonderDugmesi } from '../../../shared/ui/gonder-dugmesi';
import { GenelHata } from '../../../shared/ui/hata-iletisi';
import { kaydiEtiketle } from '../../../shared/yetki/yetki';
import { Can } from '../../../shared/yetki/yetki-saglayici';
import { BOS_KULLANICI_IS_DURUMU } from '../_shared/form-durumu';
import {
  gorunenAdiDegistir,
  kullaniciAdiniDegistir,
  kullaniciyiUnut,
  parolaKoduUret,
  pasifeAl,
  yenidenAc,
} from './kullanici-eylemleri';
import type { KullaniciKaydi } from './kullanici-kaydi';
import { ParolaAdresi } from '../parola/parola-adresi';

// Kayıt sayfasındaki işler (TS-004 "Yönetim ekranları" ve "Yetki kurallarının ekrana
// taşınması"): her iş kayıt düzeyinde, kayıt türüyle etiketlenerek sorulur; görünen ad formu
// ayrıca kolon düzeyinde sorulur. Görünmeyen iş ekranda hiç yer almaz; son sözü backend söyler.
// Kayıt istemcide etiketlenir; etiket sunucudan istemciye geçerken korunmaz.

const IKINCIL_DUGME =
  'rounded border border-gray-500 px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

function GorunenAdFormu({ id }: Readonly<{ id: string }>) {
  const [durum, eylem] = useActionState(gorunenAdiDegistir, BOS_KULLANICI_IS_DURUMU);
  return (
    <form action={eylem} aria-label="Görünen adı değiştir" className="flex flex-col gap-4">
      <GenelHata ileti={durum.genelHata} />
      <input type="hidden" name="id" value={id} />
      <Alan
        ad="gorunenAd"
        etiket="Yeni görünen ad"
        tur="text"
        otomatikTamamlama="off"
        hata={durum.alanHatalari['gorunenAd']}
      />
      <GonderDugmesi>Görünen adı değiştir</GonderDugmesi>
    </form>
  );
}

function KullaniciAdiFormu({ id }: Readonly<{ id: string }>) {
  const [durum, eylem] = useActionState(kullaniciAdiniDegistir, BOS_KULLANICI_IS_DURUMU);
  return (
    <form action={eylem} aria-label="Kullanıcı adını değiştir" className="flex flex-col gap-4">
      <GenelHata ileti={durum.genelHata} />
      <input type="hidden" name="id" value={id} />
      <Alan
        ad="kullaniciAdi"
        etiket="Yeni kullanıcı adı"
        tur="text"
        otomatikTamamlama="off"
        hata={durum.alanHatalari['kullaniciAdi']}
      />
      <p>Ad değişince kişinin bütün oturumları kapanır.</p>
      <GonderDugmesi>Kullanıcı adını değiştir</GonderDugmesi>
    </form>
  );
}

// Geri alınamaz olduğu için iki adımlıdır: başlatıcı sayfa içindeki onay adımını açar (details
// betiksiz de açılır), işi onay adımındaki form yapar. Hata dönen adım açık çizilir; betiksiz
// gönderimde sayfa yeniden çizildiğinde hata kapalı adımda kalmaz.
function UnutIsi({ id, gorunenAd }: Readonly<{ id: string; gorunenAd: string }>) {
  const [durum, eylem] = useActionState(kullaniciyiUnut, BOS_KULLANICI_IS_DURUMU);
  const hataVar = durum.genelHata !== null || Object.keys(durum.alanHatalari).length > 0;
  return (
    <details open={hataVar}>
      <summary className={`${IKINCIL_DUGME} w-fit`}>Kullanıcıyı unut</summary>
      <div className="mt-4 flex flex-col gap-4">
        <GenelHata ileti={durum.genelHata} />
        <form action={eylem} aria-label="Kullanıcıyı unut" className="flex flex-col gap-4">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="kayitAdi" value={gorunenAd} />
          <p>
            Bu iş geri alınamaz: kişi giremez ve yeniden açılamaz; kullanıcı adı ve görünen adı
            silinir.
          </p>
          <Alan
            ad="onayAdi"
            etiket={`Onaylamak için kişinin görünen adını yaz: ${gorunenAd}`}
            tur="text"
            otomatikTamamlama="off"
            hata={durum.alanHatalari['onayAdi']}
          />
          <GonderDugmesi>Evet, unut</GonderDugmesi>
        </form>
      </div>
    </details>
  );
}

// İki adımlıdır: ilk düğme onay satırını açar, işi onay satırındaki düğme yapar.
function PasifeAlIsi({ id }: Readonly<{ id: string }>) {
  const [onayAcik, onayAcikYap] = useState(false);
  const [durum, eylem] = useActionState(pasifeAl, BOS_KULLANICI_IS_DURUMU);
  return (
    <div className="flex flex-col gap-2">
      <GenelHata ileti={durum.genelHata} />
      {onayAcik ? (
        <form action={eylem} className="flex flex-wrap items-center gap-4">
          <input type="hidden" name="id" value={id} />
          <p>Kullanıcı pasife alınsın mı?</p>
          <GonderDugmesi>Evet, pasife al</GonderDugmesi>
          <button
            type="button"
            autoFocus
            onClick={() => {
              onayAcikYap(false);
            }}
            className={IKINCIL_DUGME}
          >
            Vazgeç
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            onayAcikYap(true);
          }}
          className={IKINCIL_DUGME}
        >
          Pasife al
        </button>
      )}
    </div>
  );
}

function YenidenAcIsi({ id }: Readonly<{ id: string }>) {
  const [durum, eylem] = useActionState(yenidenAc, BOS_KULLANICI_IS_DURUMU);
  return (
    <form action={eylem} className="flex flex-col items-start gap-2">
      <GenelHata ileti={durum.genelHata} />
      <input type="hidden" name="id" value={id} />
      <GonderDugmesi>Yeniden aç</GonderDugmesi>
    </form>
  );
}

function KodUretIsi({ id }: Readonly<{ id: string }>) {
  const [durum, eylem] = useActionState(parolaKoduUret, BOS_KULLANICI_IS_DURUMU);
  return (
    <form action={eylem} className="flex flex-col items-start gap-2">
      <GenelHata ileti={durum.genelHata} />
      {durum.parolaAdresi !== null && <ParolaAdresi adres={durum.parolaAdresi} />}
      <input type="hidden" name="id" value={id} />
      <GonderDugmesi>Parola belirleme kodu üret</GonderDugmesi>
    </form>
  );
}

// Durumu görünmeyen kayıtta (pasifZamani gelmedi) ne pasife al ne yeniden aç gösterilir.
// Unutulmuş kişide hiçbir iş gösterilmez. Kullanıcı adını değiştirme ve unutma yalnız sistem
// aktörü olmadığı ve unutulmadığı görünen kayıtta gösterilir (TS-011 "Yapı" 9 ve 10); unutma,
// onayda yazılacak görünen ad gelmediyse de gösterilmez.
export function KullaniciIsleri({ kayit }: Readonly<{ kayit: KullaniciKaydi }>) {
  if (typeof kayit.unutulmaZamani === 'string') {
    return <p>Bu kullanıcı unutuldu; kaydında iş yapılamaz.</p>;
  }
  const etiketli = kaydiEtiketle('Kullanici', kayit);
  const siradanKisi = kayit.sistemAktoru === false && kayit.unutulmaZamani === null;
  return (
    <div className="flex flex-col gap-6">
      <Can I="guncelle" this={etiketli} field="gorunenAd">
        <GorunenAdFormu id={kayit.id} />
      </Can>
      {siradanKisi && (
        <Can I="giris_bilgisini_degistir" this={etiketli}>
          <KullaniciAdiFormu id={kayit.id} />
        </Can>
      )}
      {kayit.pasifZamani === null && (
        <Can I="pasife_al" this={etiketli}>
          <PasifeAlIsi id={kayit.id} />
        </Can>
      )}
      {typeof kayit.pasifZamani === 'string' && (
        <Can I="yeniden_ac" this={etiketli}>
          <YenidenAcIsi id={kayit.id} />
        </Can>
      )}
      <Can I="parola_baglantisi_uret" this={etiketli}>
        <KodUretIsi id={kayit.id} />
      </Can>
      {siradanKisi && typeof kayit.gorunenAd === 'string' && (
        <Can I="unut" this={etiketli}>
          <UnutIsi id={kayit.id} gorunenAd={kayit.gorunenAd} />
        </Can>
      )}
    </div>
  );
}
