-- AlterTable
-- Var olan satırlar varsayılanı alır (işaretsiz); hangi izinlerin işaretli olduğunu tohum göçü
-- 202612010000-kimlik-hesap-yonetimi-izinleri yazar (KR-020 AK-3, AK-4).
ALTER TABLE "izin" ADD COLUMN     "hesap_yonetimi" BOOLEAN NOT NULL DEFAULT false;
