-- CreateTable
CREATE TABLE "bilinen_cihaz" (
    "id" UUID NOT NULL,
    "kullanici_id" UUID NOT NULL,
    "sir_ozeti" TEXT NOT NULL,
    "verilme_zamani" TIMESTAMPTZ NOT NULL,
    "son_kullanim_zamani" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "bilinen_cihaz_ba" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bilinen_cihaz_sir_ozeti_tekil" ON "bilinen_cihaz"("sir_ozeti");

-- CreateIndex
CREATE INDEX "bilinen_cihaz_kullanici_id_dizin" ON "bilinen_cihaz"("kullanici_id");

-- AddForeignKey
ALTER TABLE "bilinen_cihaz" ADD CONSTRAINT "bilinen_cihaz_kullanici_id_ya" FOREIGN KEY ("kullanici_id") REFERENCES "kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ELLE YAZILDI (başlangıç): bu satırdan sonrası Prisma'nın ürettiği SQL değildir; şema dilinde
-- ifade edilemeyen nesnelerdir.

-- ELLE YAZILDI: deneme sayacının üçüncü anahtar türü 'kanit'tır; adresi bilinen cihaz kanıtının
-- kimliğidir ve boş olmaz (KR-018). Öbür iki türün koşulu değişmez.
ALTER TABLE "deneme_sayaci" DROP CONSTRAINT "deneme_sayaci_anahtar_denetim";
ALTER TABLE "deneme_sayaci" ADD CONSTRAINT "deneme_sayaci_anahtar_denetim" CHECK ((tur = 'cift' AND adres <> '') OR (tur = 'hesap' AND adres = '') OR (tur = 'kanit' AND adres <> ''));

-- ELLE YAZILDI (bitiş)
