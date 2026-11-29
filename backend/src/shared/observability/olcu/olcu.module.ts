import { Module } from '@nestjs/common';
import { OlayModule } from '../../messaging/olay.module.js';
import { IzModule } from '../iz/iz.module.js';
import { OlcuController } from './olcu.controller.js';

// Ölçü ucu (TS-011 "Yapı" A 2): aktarıcıları, abone defterini ve kuyruk kapısını kendi modüllerinden alır.
@Module({
  imports: [OlayModule, IzModule],
  controllers: [OlcuController],
})
export class OlcuModule {}
