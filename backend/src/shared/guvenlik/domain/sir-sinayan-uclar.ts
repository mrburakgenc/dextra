// Sır sınayan uçların sayılı listesi (TS-010 "Yapı" A 7): parola, belirteç ya da bağlantı kodu gibi bir
// sırrı sınayan her uç burada adıyla durur. Açılış denetimi listedeki her ucun uygulamada var
// olduğuna ve DenemeSinirli işaretini taşıdığına bakar; biri tutmazsa uygulama açılmaz. Yeni bir sır
// sınayan uç eklenirken adı bu listeye yazılır ve uca işaret konur. Öğe, ucun `Sinif.yontem` adıdır
// (açılış denetiminin hata iletisindeki ad).
export const SIR_SINAYAN_UCLAR: readonly string[] = [
  'OturumController.giris',
  'OturumController.yenile',
  'ParolaController.belirle',
  'ParolaController.degistir',
];

// Listeyi açılış denetimine veren belirteç; GuvenlikModule yukarıdaki listeyi bağlar.
export const SIR_SINAYAN_LISTESI = Symbol('SIR_SINAYAN_LISTESI');
