-- CreateTable
CREATE TABLE "deneme_sayaci" (
    "tur" TEXT NOT NULL,
    "hesap" TEXT NOT NULL,
    "adres" TEXT NOT NULL,
    "sayi" INTEGER NOT NULL,
    "pencere_baslangici" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "deneme_sayaci_ba" PRIMARY KEY ("tur","hesap","adres")
);

-- ELLE YAZILDI (başlangıç): bu satırdan sonrası Prisma'nın ürettiği SQL değildir; şema dilinde
-- ifade edilemeyen nesnelerdir.

-- ELLE YAZILDI: anahtar türü 'cift' ise adres doludur, 'hesap' ise boştur (TS-010 "Yapı" A 2).
ALTER TABLE "deneme_sayaci" ADD CONSTRAINT "deneme_sayaci_anahtar_denetim" CHECK ((tur = 'cift' AND adres <> '') OR (tur = 'hesap' AND adres = ''));

-- ELLE YAZILDI (bitiş)
