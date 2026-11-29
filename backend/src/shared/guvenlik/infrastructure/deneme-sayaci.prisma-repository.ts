import type {
  Registrar,
  RepoIstemcisi,
} from '../../database/infrastructure/registrar.js';
import { DENEME_SINIRLARI } from '../domain/deneme-siniri.js';
import {
  DENEME_SAYACI_REPO,
  type DenemeSayaciRepo,
  type SayacDurumu,
} from '../domain/i-deneme-sayaci.repository.js';

const CIFT_PENCERESI_SN = DENEME_SINIRLARI.cift.pencereSn;
const HESAP_PENCERESI_SN = DENEME_SINIRLARI.hesap.pencereSn;

// Sorgular ham SQL'dir: tek ifadede açıp kilitleme (ON CONFLICT DO UPDATE) ve SKIP LOCKED Prisma'nın
// model arayüzünde yoktur. Zaman veritabanının saatidir (clock_timestamp). Kilit sırası her yerde
// önce çift, sonra hesaptır; aynı hesaba farklı adreslerden gelen işlemler kilitlenme döngüsüne girmez.
function denemeSayaciRepo(istemci: RepoIstemcisi): DenemeSayaciRepo {
  return {
    // Satır yoksa sayısı 0 olarak açılır; varsa güncelleme satırı kilitler. Güncellemenin sağ tarafı
    // satırın eski hâlidir; RETURNING yeni hâlini döner. Adressiz (adres: null) anahtarda çiftin satırı
    // açılmaz; artir ve basariliSay'ın çifte dokunan kısmı boş adresle hiçbir satır tutmaz (tablonun
    // denetimi çiftin adresini boş bırakmaz). Saat ifadede bir kez okunur (simdi): pencere kararı, yeni
    // pencere başlangıcı ve kalan süre aynı okumadan türer; güncellemede o değer excluded'dadır.
    kilitle: async ({ hesap, adres }) => {
      const satirlar = await istemci.$queryRaw<SayacDurumu[]>`
        with simdi as (select clock_timestamp() as an),
        yazilan as (
        insert into deneme_sayaci as d (tur, hesap, adres, sayi, pencere_baslangici)
        select a.tur, ${hesap}, a.adres, 0, (select an from simdi)
          from (values ('cift', ${adres ?? ''}::text), ('hesap', '')) as a (tur, adres)
         where a.tur = 'hesap' or ${adres !== null}::boolean
        on conflict (tur, hesap, adres) do update set
          sayi = case when d.pencere_baslangici <= excluded.pencere_baslangici - make_interval(secs =>
                   case d.tur when 'cift' then ${CIFT_PENCERESI_SN}::int else ${HESAP_PENCERESI_SN}::int end)
                 then 0 else d.sayi end,
          pencere_baslangici = case when d.pencere_baslangici <= excluded.pencere_baslangici - make_interval(secs =>
                   case d.tur when 'cift' then ${CIFT_PENCERESI_SN}::int else ${HESAP_PENCERESI_SN}::int end)
                 then excluded.pencere_baslangici else d.pencere_baslangici end
        returning d.tur, d.sayi, d.pencere_baslangici)
        select y.tur, y.sayi,
          greatest(1, ceil(extract(epoch from y.pencere_baslangici + make_interval(secs =>
            case y.tur when 'cift' then ${CIFT_PENCERESI_SN}::int else ${HESAP_PENCERESI_SN}::int end)
            - s.an)))::int as "kalanSn"
          from yazilan y, simdi s`;
      return satirlar;
    },
    artir: async ({ hesap, adres }) => {
      await istemci.$executeRaw`update deneme_sayaci set sayi = sayi + 1
         where (tur = 'cift' and hesap = ${hesap} and adres = ${adres ?? ''})
            or (tur = 'hesap' and hesap = ${hesap} and adres = '')`;
    },
    basariliSay: async ({ hesap, adres }, pay) => {
      await istemci.$executeRaw`delete from deneme_sayaci
         where tur = 'cift' and hesap = ${hesap} and adres = ${adres ?? ''}`;
      if (pay === 0) {
        return;
      }
      await istemci.$executeRaw`update deneme_sayaci set sayi = greatest(sayi - 1, 0)
         where tur = 'hesap' and hesap = ${hesap} and adres = ''`;
    },
    eskileriSil: (enCok) =>
      istemci.$executeRaw`delete from deneme_sayaci where (tur, hesap, adres) in (
          select tur, hesap, adres from deneme_sayaci
           where pencere_baslangici <= clock_timestamp() - make_interval(secs =>
                   case tur when 'cift' then ${CIFT_PENCERESI_SN}::int else ${HESAP_PENCERESI_SN}::int end)
           limit ${enCok}
             for update skip locked)`,
  };
}

// Ortak tablonun repository'si ortak kodun kaydıyla Unit of Work'e tanıtılır (KR-011).
export function denemeSayaciRepoKaydet(registrar: Registrar): void {
  registrar.register(DENEME_SAYACI_REPO, denemeSayaciRepo);
}
