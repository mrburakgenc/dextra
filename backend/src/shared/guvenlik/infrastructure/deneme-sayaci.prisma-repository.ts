import type {
  Registrar,
  RepoIstemcisi,
} from '../../database/infrastructure/registrar.js';
import {
  DENEME_SINIRLARI,
  sayacSatirlari,
} from '../domain/deneme-siniri.js';
import {
  DENEME_SAYACI_REPO,
  type DenemeSayaciRepo,
  type SayacDurumu,
} from '../domain/i-deneme-sayaci.repository.js';

const CIFT_PENCERESI_SN = DENEME_SINIRLARI.cift.pencereSn;
const HESAP_PENCERESI_SN = DENEME_SINIRLARI.hesap.pencereSn;
const KANIT_PENCERESI_SN = DENEME_SINIRLARI.kanit.pencereSn;

// Sorgular ham SQL'dir: tek ifadede açıp kilitleme (ON CONFLICT DO UPDATE) ve SKIP LOCKED Prisma'nın
// model arayüzünde yoktur. Zaman veritabanının saatidir (clock_timestamp). Kilit sırası her yerde
// önce çift, sonra hesaptır; aynı hesaba farklı adreslerden gelen işlemler kilitlenme döngüsüne girmez.
// Kanıtlı anahtar yalnız kendi satırını kilitler.

// Satırların türleri ve adresleri, unnest'e verilecek iki dizi olarak.
function sutunlar(satirlar: { tur: string; adres: string }[]): {
  turler: string[];
  adresler: string[];
} {
  return {
    turler: satirlar.map((satir) => satir.tur),
    adresler: satirlar.map((satir) => satir.adres),
  };
}

function denemeSayaciRepo(istemci: RepoIstemcisi): DenemeSayaciRepo {
  return {
    // Satır yoksa sayısı 0 olarak açılır; varsa güncelleme satırı kilitler. Güncellemenin sağ tarafı
    // satırın eski hâlidir; RETURNING yeni hâlini döner. Açılan satırlar anahtarın sayaç satırlarıdır
    // (sayacSatirlari; adressiz anahtarda çift, kanıtlı anahtarda çift ve hesap yoktur), kilit
    // sırası onların sırasıdır. Saat ifadede bir kez okunur (simdi): pencere kararı, yeni pencere
    // başlangıcı ve kalan süre aynı okumadan türer; güncellemede o değer excluded'dadır.
    kilitle: async (anahtar) => {
      const { turler, adresler } = sutunlar(sayacSatirlari(anahtar));
      const satirlar = await istemci.$queryRaw<SayacDurumu[]>`
        with simdi as (select clock_timestamp() as an),
        yazilan as (
        insert into deneme_sayaci as d (tur, hesap, adres, sayi, pencere_baslangici)
        select a.tur, ${anahtar.hesap}, a.adres, 0, (select an from simdi)
          from unnest(${turler}::text[], ${adresler}::text[]) with ordinality as a (tur, adres, sira)
         order by a.sira
        on conflict (tur, hesap, adres) do update set
          sayi = case when d.pencere_baslangici <= excluded.pencere_baslangici - make_interval(secs =>
                   case d.tur when 'cift' then ${CIFT_PENCERESI_SN}::int when 'kanit' then ${KANIT_PENCERESI_SN}::int else ${HESAP_PENCERESI_SN}::int end)
                 then 0 else d.sayi end,
          pencere_baslangici = case when d.pencere_baslangici <= excluded.pencere_baslangici - make_interval(secs =>
                   case d.tur when 'cift' then ${CIFT_PENCERESI_SN}::int when 'kanit' then ${KANIT_PENCERESI_SN}::int else ${HESAP_PENCERESI_SN}::int end)
                 then excluded.pencere_baslangici else d.pencere_baslangici end
        returning d.tur, d.sayi, d.pencere_baslangici)
        select y.tur, y.sayi,
          greatest(1, ceil(extract(epoch from y.pencere_baslangici + make_interval(secs =>
            case y.tur when 'cift' then ${CIFT_PENCERESI_SN}::int when 'kanit' then ${KANIT_PENCERESI_SN}::int else ${HESAP_PENCERESI_SN}::int end)
            - s.an)))::int as "kalanSn"
          from yazilan y, simdi s`;
      return satirlar;
    },
    artir: async (anahtar) => {
      const { turler, adresler } = sutunlar(sayacSatirlari(anahtar));
      await istemci.$executeRaw`update deneme_sayaci set sayi = sayi + 1
         where hesap = ${anahtar.hesap}
           and (tur, adres) in (select * from unnest(${turler}::text[], ${adresler}::text[]))`;
    },
    // Hesabın satırı dışındaki satırlar (çift ya da kanıt) silinir; hesabın satırından pay düşülür.
    basariliSay: async (anahtar, pay) => {
      const satirlar = sayacSatirlari(anahtar);
      const { turler, adresler } = sutunlar(
        satirlar.filter((satir) => satir.tur !== 'hesap'),
      );
      await istemci.$executeRaw`delete from deneme_sayaci
         where hesap = ${anahtar.hesap}
           and (tur, adres) in (select * from unnest(${turler}::text[], ${adresler}::text[]))`;
      if (pay === 0 || !satirlar.some((satir) => satir.tur === 'hesap')) {
        return;
      }
      await istemci.$executeRaw`update deneme_sayaci set sayi = greatest(sayi - 1, 0)
         where tur = 'hesap' and hesap = ${anahtar.hesap} and adres = ''`;
    },
    eskileriSil: (enCok) =>
      istemci.$executeRaw`delete from deneme_sayaci where (tur, hesap, adres) in (
          select tur, hesap, adres from deneme_sayaci
           where pencere_baslangici <= clock_timestamp() - make_interval(secs =>
                   case tur when 'cift' then ${CIFT_PENCERESI_SN}::int when 'kanit' then ${KANIT_PENCERESI_SN}::int else ${HESAP_PENCERESI_SN}::int end)
           limit ${enCok}
             for update skip locked)`,
  };
}

// Ortak tablonun repository'si ortak kodun kaydıyla Unit of Work'e tanıtılır (KR-011).
export function denemeSayaciRepoKaydet(registrar: Registrar): void {
  registrar.register(DENEME_SAYACI_REPO, denemeSayaciRepo);
}
