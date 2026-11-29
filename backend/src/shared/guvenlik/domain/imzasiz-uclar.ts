// Aracı katmanın adres imzası olmadan çağrılabilen uçların sayılı listesi (TS-010 "Yapı" C 13; AK-7).
// Listede olmayan her uç imza ister: imzasız istek zincirin ilk halkasında (AdresSayaciGuard) reddedilir.
// Listedeki uç genel hız sınırında da sayılmaz (TS-010 "Yapı" B 8). Açılış denetimi listedeki her ucun
// uygulamada var olduğuna ve herkese açık olduğuna bakar; biri tutmazsa uygulama açılmaz. Öğe, ucun
// `Sinif.yontem` adıdır (açılış denetiminin hata iletisindeki ad). Uçlar: GET /health, GET /health/ready
// ve GET /metrics (TS-011 AK-1, AK-2).
export const IMZASIZ_UCLAR: readonly string[] = [
  'HealthController.check',
  'HazirOlmaController.hazir',
  'OlcuController.olculer',
];

// Listeyi guard'lara ve açılış denetimine veren belirteç; GuvenlikModule yukarıdaki listeyi bağlar.
export const IMZASIZ_LISTESI = Symbol('IMZASIZ_LISTESI');
