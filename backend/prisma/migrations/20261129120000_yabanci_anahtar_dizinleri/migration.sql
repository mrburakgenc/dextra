-- CreateIndex
CREATE INDEX "parola_baglantisi_olusturan_id_dizin" ON "parola_baglantisi"("olusturan_id");

-- CreateIndex
CREATE INDEX "uyelik_grup_id_dizin" ON "uyelik"("grup_id");

-- CreateIndex
CREATE INDEX "uyelik_rol_id_dizin" ON "uyelik"("rol_id");

-- CreateIndex
CREATE INDEX "yetenek_rol_id_dizin" ON "yetenek"("rol_id");

-- CreateIndex
CREATE INDEX "yetenek_izin_id_dizin" ON "yetenek"("izin_id");

-- CreateIndex
CREATE INDEX "yetenek_yerine_gectigi_id_dizin" ON "yetenek"("yerine_gectigi_id");
