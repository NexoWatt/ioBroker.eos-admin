# Geräteprofile im integrierten EOS-Gerätemodul

Stand 11. Dezember 2026 im Arbeitsbaum auf Basis von EOS Admin 9.0.50. Der Katalogabgleich umfasst jedes im Geräteeditor angebotene Profil. Die Profil-ID entspricht dem gespeicherten `templateId` und eignet sich zum Suchen einer bestehenden Konfiguration. [Prüfbericht](komponentenanbindung-2026-12-11.md)

Die Spalten „Lesen“ und „Schreiben“ zählen die statisch deklarierten Datenpunkte. Ein les- und schreibbarer Datenpunkt zählt in beiden Spalten. „Stellaliase“ zählt die im gemeinsamen Aliasvertrag v1 ausgewiesenen Schreibwege. Die Zahlen beschreiben die Software-Schnittstelle. Für die Stellwirkung am Gerät sind zusätzlich Rechte, Konfiguration, Gerätemodell, Firmware und die Bestätigung durch das Gerät maßgeblich. Dynamisch konfigurierte Datenpunkte sind in diesen Zahlen nicht enthalten.

| Profil-ID | Herstellerbezeichnung | Protokolle | Lesen | Schreiben | Stellaliase |
|---|---|---|---:|---:|---:|
| `battery_inverter.refu88k.BatteryInverterRefuStore88kImpl` | REFU | modbusTcp, modbusRtu | 41 | 3 | 0 |
| `battery_inverter.sinexcel.BatteryInverterSinexcelImpl` | Sinexcel | modbusTcp, modbusRtu | 340 | 301 | 3 |
| `battery_inverter.victron.VictronBatteryInverterImpl` | Victron | modbusTcp, modbusRtu | 42 | 0 | 0 |
| `battery.bmw.BatteryBmwImpl` | BMW | modbusTcp, modbusRtu | 36 | 1 | 0 |
| `battery.bydcommercial.BydBatteryBoxCommercialC130Impl` | BYD | modbusTcp, modbusRtu | 275 | 2 | 0 |
| `battery.fenecon.BatteryFeneconCommercialImpl` | FENECON | modbusTcp, modbusRtu | 24 | 3 | 0 |
| `battery.fenecon.BatteryFeneconHomeImpl` | FENECON | modbusTcp, modbusRtu | 23 | 0 | 0 |
| `battery.pylontech.PylontechPowercubeM2BatteryImpl` | Pylontech | modbusTcp, modbusRtu | 44 | 1 | 0 |
| `battery.sma.SmaBatteryImpl` | SMA | modbusTcp, modbusRtu | 16 | 3 | 4 |
| `battery.soltaro.BatterySoltaroClusterVersionBImpl` | Soltaro | modbusTcp, modbusRtu | 29 | 21 | 0 |
| `battery.soltaro.BatterySoltaroClusterVersionCImpl` | Soltaro | modbusTcp, modbusRtu | 26 | 18 | 0 |
| `battery.soltaro.BatterySoltaroSingleRackVersionAImpl` | Soltaro | modbusTcp, modbusRtu | 313 | 6 | 0 |
| `battery.soltaro.BatterySoltaroSingleRackVersionBImpl` | Soltaro | modbusTcp, modbusRtu | 242 | 148 | 0 |
| `battery.soltaro.BatterySoltaroSingleRackVersionCImpl` | Soltaro | modbusTcp, modbusRtu | 43 | 23 | 0 |
| `battery.victron.VictronBatteryImpl` | Victron | modbusTcp, modbusRtu | 84 | 0 | 0 |
| `charger.goodwe.AbstractGoodWeEtCharger` | Goodwe | modbusTcp, modbusRtu | 3 | 0 | 0 |
| `dc_charger.victron.VictronDcChargerImpl` | Victron | modbusTcp, modbusRtu | 40 | 0 | 0 |
| `ess.adstec.EssAdstecStoraxeImpl` | ADS-TEC | modbusTcp, modbusRtu | 10 | 0 | 0 |
| `ess.deye.singlePhase.modbusRtu` | DEYE | modbusRtu | 52 | 4 | 0 |
| `ess.deye.threePhaseHv.modbusRtu` | DEYE | modbusRtu | 71 | 4 | 0 |
| `ess.deye.threePhaseLv.modbusRtu` | DEYE | modbusRtu | 71 | 4 | 0 |
| `ess.fenecon.AbstractEssFeneconCommercial40Pv` | FENECON | modbusTcp, modbusRtu | 41 | 1 | 1 |
| `ess.fenecon.AbstractFeneconDessCharger` | FENECON | modbusTcp, modbusRtu | 2 | 0 | 0 |
| `ess.fenecon.EssFeneconCommercial40Impl` | FENECON | modbusTcp, modbusRtu | 284 | 3 | 3 |
| `ess.fenecon.FeneconDessEssImpl` | FENECON | modbusTcp, modbusRtu | 10 | 0 | 0 |
| `ess.fenecon.FeneconHomeEssImpl` | FENECON | modbusTcp, modbusRtu | 66 | 7 | 7 |
| `ess.fenecon.FeneconMiniEssImpl` | FENECON | modbusTcp, modbusRtu | 85 | 8 | 0 |
| `ess.fenecon.FeneconProEssImpl` | FENECON | modbusTcp, modbusRtu | 73 | 13 | 3 |
| `ess.foxess.FoxESSH3Ess` | FoxESS | modbusTcp, modbusRtu | 31 | 11 | 7 |
| `ess.foxess.FoxESSH3ProEss` | FoxESS | modbusTcp, modbusRtu | 31 | 11 | 7 |
| `ess.kaco.gridsave.sunspec.v1` | KACO | modbusTcp, modbusRtu | 131 | 37 | 1 |
| `ess.kaco.hybrid10.sunspec.v1` | KACO | modbusTcp, modbusRtu | 131 | 37 | 1 |
| `ess.kostal.KostalManagedEssBigEndianImpl` | Kostal | modbusTcp, modbusRtu | 22 | 5 | 7 |
| `ess.kostal.KostalManagedEssImpl` | Kostal | modbusTcp, modbusRtu | 22 | 5 | 7 |
| `ess.samsung.sdi.http.v1` | Samsung | http | 8 | 0 | 0 |
| `ess.sma.EssSmaSunnyIslandImpl` | SMA | modbusTcp, modbusRtu | 39 | 6 | 4 |
| `ess.solax.Ems1000ModbusTcp` | SolaX | modbusTcp | 34 | 13 | 6 |
| `ess.solax.SolaXHybridX1X3Ess` | SolaX | modbusTcp, modbusRtu | 31 | 11 | 9 |
| `ess.sungrow.iHomeManagerV101` | Sungrow | modbusTcp, modbusRtu | 47 | 12 | 6 |
| `ess.sungrow.Logger1000_3000_4000` | Sungrow | modbusTcp, modbusRtu | 80 | 23 | 9 |
| `ess.sungrow.ResidentialHybridV119` | Sungrow | modbusTcp, modbusRtu | 801 | 60 | 10 |
| `ess.sunspec.generic.basic124.v1` | SunSpec | modbusTcp, modbusRtu, modbusAscii | 79 | 34 | 1 |
| `ess.tesla.powerwall2.gateway.http.v1` | Tesla | http | 13 | 0 | 0 |
| `ess.tesvolt.iotGateway.mqttV2` | TESVOLT | mqtt | 91 | 1 | 3 |
| `ess.tesvolt.TesvoltEnergyManagerVermarkter` | TESVOLT | modbusTcp | 23 | 8 | 7 |
| `ess.varta.element.modbusTcpV14` | VARTA | modbusTcp | 32 | 5 | 0 |
| `ess.varta.elementBackup.modbusTcpV14` | VARTA | modbusTcp | 40 | 5 | 0 |
| `ess.varta.flexStorage.modbusTcpV14` | VARTA | modbusTcp | 60 | 25 | 0 |
| `ess.varta.link.modbusTcpV14` | VARTA | modbusTcp | 25 | 4 | 0 |
| `ess.varta.oneL.modbusTcpV14` | VARTA | modbusTcp | 32 | 5 | 0 |
| `ess.varta.oneXL.modbusTcpV14` | VARTA | modbusTcp | 32 | 5 | 0 |
| `ess.varta.pulse.modbusTcpV14` | VARTA | modbusTcp | 42 | 6 | 0 |
| `ess.varta.pulseNeo.modbusTcpV14` | VARTA | modbusTcp | 62 | 23 | 0 |
| `ess.victron.VictronEssImpl` | Victron | modbusTcp, modbusRtu | 94 | 7 | 4 |
| `evcs.abl.emh1.evcc2_3.modbusAscii` | ABL | modbusAscii | 20 | 2 | 3 |
| `evcs.abl.EvcsAblImpl` | ABL | modbusTcp, modbusRtu | 7 | 1 | 1 |
| `evcs.alfen.ng9xx.ace.socket1.modbusTcp` | Alfen | modbusTcp | 17 | 2 | 4 |
| `evcs.alfen.ng9xx.ace.socket2.modbusTcp` | Alfen | modbusTcp | 17 | 2 | 4 |
| `evcs.alfen.ng9xx.ace.station.modbusTcp` | Alfen | modbusTcp | 51 | 6 | 4 |
| `evcs.alpitronic.hypercharger.connector1` | Alpitronic | modbusTcp | 27 | 3 | 1 |
| `evcs.alpitronic.hypercharger.connector2` | Alpitronic | modbusTcp | 27 | 3 | 1 |
| `evcs.alpitronic.hypercharger.connector3` | Alpitronic | modbusTcp | 27 | 3 | 1 |
| `evcs.alpitronic.hypercharger.connector4` | Alpitronic | modbusTcp | 27 | 3 | 1 |
| `evcs.alpitronic.hypercharger.station` | Alpitronic | modbusTcp | 11 | 1 | 1 |
| `evcs.goe.chargerhome.http.v1` | go-e | http | 15 | 2 | 2 |
| `evcs.goe.EvcsGoeModbusImpl` | go-e | modbusTcp, modbusRtu | 8 | 0 | 0 |
| `evcs.goe.gemini.http.v2` | go-e | http | 13 | 2 | 2 |
| `evcs.goe.gemini.http.v2.legacy` | go-e | http | 13 | 2 | 2 |
| `evcs.heidelberg.EvcsHeidelbergEnergyImpl` | Heidelberg | modbusTcp, modbusRtu | 12 | 4 | 1 |
| `evcs.keba.EvcsKebaModbusImpl` | KEBA | modbusTcp | 35 | 9 | 7 |
| `evcs.keba.udp.KeContactP20P30` | KEBA | udp | 18 | 2 | 2 |
| `evcs.mennekes.amtron4you500.4business700.modbusTcp` | MENNEKES | modbusTcp | 78 | 12 | 6 |
| `evcs.mennekes.EvcsMennekesImpl` | Mennekes | modbusTcp, modbusRtu | 9 | 1 | 1 |
| `evcs.oem.modbusV1003.connector1` | DEPower | modbusTcp | 40 | 5 | 2 |
| `evcs.oem.modbusV1003.connector2` | DEPower | modbusTcp | 40 | 5 | 2 |
| `evcs.openwb.lp1.mqtt.v1` | openWB | mqtt | 15 | 0 | 0 |
| `evcs.openwb.lp2.mqtt.v1` | openWB | mqtt | 15 | 0 | 0 |
| `evcs.solax.SolaXHacG2` | SolaX | modbusTcp, modbusRtu | 24 | 5 | 2 |
| `evcs.spelsberg.EvcsSpelsbergSmartImpl` | Spelsberg | modbusTcp, modbusRtu | 23 | 4 | 2 |
| `evcs.webasto.EvcsWebastoNextImpl` | Webasto | modbusTcp, modbusRtu | 29 | 5 | 3 |
| `evcs.webasto.EvcsWebastoUniteImpl` | Webasto | modbusTcp, modbusRtu | 36 | 8 | 1 |
| `evcs.weidmueller.chargeWallboxBusiness.modbusTcp` | Weidmüller | modbusTcp | 23 | 3 | 3 |
| `evse.chargepoint.EvseAlpitronicImpl` | ChargePoint | modbusTcp, modbusRtu | 14 | 2 | 0 |
| `evse.chargepoint.EvseChargePointHeidelbergConnectImpl` | ChargePoint | modbusTcp, modbusRtu | 24 | 10 | 1 |
| `evse.chargepoint.EvseKebaModbusImpl` | ChargePoint | modbusTcp, modbusRtu | 28 | 6 | 4 |
| `generic.canbus.raw.v1` | Generic | canbus | 7 | 1 | 0 |
| `generic.http` | Generic | http | 1 | 0 | 0 |
| `generic.modbus` | Generic | modbusTcp, modbusRtu | 3 | 1 | 0 |
| `generic.mqtt` | Generic | mqtt | 2 | 1 | 0 |
| `heat.askoma.HeatAskomaImpl` | Askoma | modbusTcp, modbusRtu | 1 | 0 | 0 |
| `heat.lambda.LambdaWpModbus` | LAMBDA | modbusTcp | 72 | 24 | 6 |
| `heat.mypv.HeatMyPvAcThor9sImpl` | Mypv | modbusTcp, modbusRtu | 12 | 0 | 0 |
| `heat.ovum.mira.hsm` | OVUM | modbusTcp, modbusRtu | 34 | 5 | 2 |
| `heat.ovum.mira.wpm` | OVUM | modbusTcp, modbusRtu | 8 | 0 | 0 |
| `heat.ta.cmi` | Technische Alternative | taCmi | 7 | 0 | 0 |
| `heat.tecalor.TecalorLwzModbus` | TECALOR | modbusTcp | 15 | 7 | 1 |
| `heat.tecalor.TecalorWpm3iModbus` | TECALOR | modbusTcp | 50 | 19 | 1 |
| `io.filipowski.IoFilipowskiMrAo1Impl` | Filipowski | modbusTcp, modbusRtu | 1 | 1 | 0 |
| `io.kmtronic.IoKmtronicRelay4PortImpl` | Kmtronic | modbusTcp, modbusRtu | 8 | 8 | 4 |
| `io.kmtronic.IoKmtronicRelay8PortImpl` | Kmtronic | modbusTcp, modbusRtu | 16 | 16 | 8 |
| `io.onewire.OneWireDs18b20Temperature.V1` | 1-Wire | onewire | 1 | 0 | 0 |
| `io.shelly.plug_gen1` | Shelly | http | 5 | 1 | 0 |
| `io.shelly.plugsg3` | Shelly | http | 5 | 1 | 0 |
| `io.shelly.plus1pm` | Shelly | http | 5 | 1 | 0 |
| `io.shelly.pro4pm` | Shelly | http | 41 | 4 | 4 |
| `io.shelly.shelly1` | Shelly | http | 1 | 1 | 0 |
| `io.shelly.shelly25` | Shelly | http | 6 | 2 | 1 |
| `io.siemenslogo.SiemensLogoRelayImpl` | Siemens LOGO! | modbusTcp, modbusRtu | 12 | 8 | 8 |
| `io.wut.WebIoDigital4_57733_4xInOutImpl` | W&T | modbusTcp | 16 | 9 | 4 |
| `io.wut.WebIoDigital4_57736_16xInOutImpl` | W&T | modbusTcp | 52 | 33 | 16 |
| `io.wut.WebIoDigital4_57756_Logger16xInOutImpl` | W&T | modbusTcp | 52 | 33 | 16 |
| `meter.abb.b23.mbus.v1` | ABB | mbus | 4 | 0 | 0 |
| `meter.artemes.MeterArtemesAM2Impl` | Artemes | modbusTcp, modbusRtu | 13 | 0 | 0 |
| `meter.bcontrol.MeterBControlEM300Impl` | B-Control | modbusTcp, modbusRtu | 39 | 0 | 0 |
| `meter.bgetech.MeterBgeTechDrt428M2Impl` | BGEtech | modbusTcp, modbusRtu | 71 | 0 | 0 |
| `meter.camillebauer.MeterCamillebauerAplusImpl` | Camille Bauer | modbusTcp, modbusRtu | 17 | 0 | 0 |
| `meter.carlo.MeterCarloGavazziEm100Impl` | Carlo Gavazzi | modbusTcp, modbusRtu | 8 | 0 | 0 |
| `meter.carlo.MeterCarloGavazziEm300Impl` | Carlo Gavazzi | modbusTcp, modbusRtu | 21 | 0 | 0 |
| `meter.discovergy.inexogy.http.v1` | Discovergy | http | 11 | 0 | 0 |
| `meter.eastron.MeterEastronSdm120Impl` | Eastron | modbusTcp, modbusRtu | 5 | 0 | 0 |
| `meter.eastron.MeterEastronSdm630Impl` | Eastron | modbusTcp, modbusRtu | 18 | 0 | 0 |
| `meter.fenecon.FeneconDessGridMeterImpl` | FENECON | modbusTcp, modbusRtu | 12 | 0 | 0 |
| `meter.fenecon.FeneconDessPvMeterImpl` | FENECON | modbusTcp, modbusRtu | 3 | 0 | 0 |
| `meter.fenecon.FeneconMiniGridMeterImpl` | FENECON | modbusTcp, modbusRtu | 1 | 0 | 0 |
| `meter.fenecon.FeneconMiniPvMeterImpl` | FENECON | modbusTcp, modbusRtu | 1 | 0 | 0 |
| `meter.fenecon.FeneconProPvMeterImpl` | FENECON | modbusTcp, modbusRtu | 6 | 0 | 0 |
| `meter.hager.ecr380d` | Hager | modbusTcp, modbusRtu, modbusAscii | 22 | 0 | 0 |
| `meter.janitza.MeterJanitzaUmg104Impl` | Janitza | modbusTcp, modbusRtu | 13 | 0 | 0 |
| `meter.janitza.MeterJanitzaUmg511Impl` | Janitza | modbusTcp, modbusRtu | 11 | 0 | 0 |
| `meter.janitza.MeterJanitzaUmg604Impl` | Janitza | modbusTcp, modbusRtu | 13 | 0 | 0 |
| `meter.janitza.MeterJanitzaUmg604proImpl` | Janitza | modbusTcp, modbusRtu | 13 | 0 | 0 |
| `meter.janitza.MeterJanitzaUmg801Impl` | Janitza | modbusTcp, modbusRtu | 3 | 0 | 0 |
| `meter.janitza.MeterJanitzaUmg806Impl` | Janitza | modbusTcp, modbusRtu | 11 | 0 | 0 |
| `meter.janitza.MeterJanitzaUmg96paImpl` | Janitza | modbusTcp, modbusRtu | 17 | 0 | 0 |
| `meter.janitza.MeterJanitzaUmg96rmeImpl` | Janitza | modbusTcp, modbusRtu | 12 | 0 | 0 |
| `meter.kdk.MeterKdk2puctImpl` | Kdk | modbusTcp, modbusRtu | 27 | 0 | 0 |
| `meter.kostal.KostalGridMeterBigEndianImpl` | Kostal | modbusTcp, modbusRtu | 18 | 0 | 0 |
| `meter.kostal.KostalGridMeterImpl` | Kostal | modbusTcp, modbusRtu | 18 | 0 | 0 |
| `meter.mbus.GenericWiredMbusDevice.V1` | M-Bus | mbus | 15 | 0 | 0 |
| `meter.phoenixcontact.PhoenixContactMeterImpl` | Phoenixcontact | modbusTcp, modbusRtu | 17 | 0 | 0 |
| `meter.plexlog.MeterPlexlogDataloggerImpl` | Plexlog | modbusTcp, modbusRtu | 8 | 0 | 0 |
| `meter.pqplus.MeterPqplusUmd96Impl` | PQPlus | modbusTcp, modbusRtu | 7 | 0 | 0 |
| `meter.pqplus.MeterPqplusUmd97Impl` | PQPlus | modbusTcp, modbusRtu | 8 | 0 | 0 |
| `meter.samsung.ess.grid.http.v1` | Samsung | http | 2 | 0 | 0 |
| `meter.schneider.MeterSchneiderActi9SmartlinkImpl` | Schneider | modbusTcp, modbusRtu | 19 | 0 | 0 |
| `meter.shelly.3em_gen1` | Shelly | http | 16 | 1 | 0 |
| `meter.shelly.pro3em` | Shelly | http | 10 | 0 | 0 |
| `meter.siemens.MeterSiemensPac1600Impl` | Siemens | modbusTcp, modbusRtu | 44 | 0 | 0 |
| `meter.siemens.MeterSiemensPac2200Impl` | Siemens | modbusTcp, modbusRtu | 11 | 0 | 0 |
| `meter.siemens.MeterSiemensSicamt7kg966Impl` | Siemens | modbusTcp, modbusRtu | 27 | 0 | 0 |
| `meter.sma.MeterSmaShm20Impl` | SMA | modbusTcp, modbusRtu | 27 | 0 | 0 |
| `meter.sma.SmaEnergyMeterSpeedwireImpl` | SMA | speedwire | 23 | 0 | 0 |
| `meter.socomec.countis_e14_singlephase` | Socomec | modbusTcp, modbusRtu, modbusAscii | 7 | 0 | 0 |
| `meter.socomec.countis_e23_e24_e27_e28` | Socomec | modbusTcp, modbusRtu, modbusAscii | 19 | 0 | 0 |
| `meter.socomec.countis_e34_e44` | Socomec | modbusTcp, modbusRtu, modbusAscii | 17 | 0 | 0 |
| `meter.socomec.diris_a10` | Socomec | modbusTcp, modbusRtu, modbusAscii | 17 | 0 | 0 |
| `meter.socomec.diris_a14` | Socomec | modbusTcp, modbusRtu, modbusAscii | 17 | 0 | 0 |
| `meter.socomec.diris_b30` | Socomec | modbusTcp, modbusRtu, modbusAscii | 16 | 0 | 0 |
| `meter.sunspec.generic.model201.v1` | SunSpec | modbusTcp, modbusRtu, modbusAscii | 78 | 1 | 0 |
| `meter.sunspec.generic.model202.v1` | SunSpec | modbusTcp, modbusRtu, modbusAscii | 78 | 1 | 0 |
| `meter.sunspec.generic.model203.v1` | SunSpec | modbusTcp, modbusRtu, modbusAscii | 78 | 1 | 0 |
| `meter.victron.VictronAcInPowerMeterImpl` | Victron | modbusTcp, modbusRtu | 7 | 0 | 0 |
| `meter.victron.VictronAcOutPowerMeterImpl` | Victron | modbusTcp, modbusRtu | 10 | 0 | 0 |
| `meter.victron.VictronMeterImpl` | Victron | modbusTcp, modbusRtu | 15 | 0 | 0 |
| `meter.weidmueller.MeterWeidmueller525Impl` | Weidmüller | modbusTcp, modbusRtu | 55 | 0 | 0 |
| `meter.ziehl.MeterZiehlEfr4001IpImpl` | ZIEHL | modbusTcp, modbusRtu | 39 | 0 | 0 |
| `pv_inverter.foxess.FoxESSTG3G3PvInverter` | FoxESS | modbusTcp, modbusRtu | 29 | 3 | 0 |
| `pv_inverter.goodwe.AbstractGoodWe` | Goodwe | modbusTcp, modbusRtu | 523 | 358 | 0 |
| `pv_inverter.goodwe.GoodWeEmergencyPowerMeterImpl` | Goodwe | modbusTcp, modbusRtu | 12 | 0 | 0 |
| `pv_inverter.goodwe.GoodWeGridMeterImpl` | Goodwe | modbusTcp, modbusRtu | 4 | 0 | 0 |
| `pv_inverter.kaco.blueplanet.nx3.sunspec.v1` | KACO | modbusTcp, modbusRtu | 106 | 25 | 3 |
| `pv_inverter.kostal.KostalPvInverterBigEndianImpl` | Kostal | modbusTcp, modbusRtu | 32 | 2 | 0 |
| `pv_inverter.kostal.KostalPvInverterImpl` | Kostal | modbusTcp, modbusRtu | 32 | 2 | 0 |
| `pv_inverter.kostal.Piko1pRs485` | Kostal | kostalRs485 | 26 | 0 | 0 |
| `pv_inverter.kostal.Piko1pTcp` | Kostal | kostalTcp | 26 | 0 | 0 |
| `pv_inverter.kostal.Piko3pRs485` | Kostal | kostalRs485 | 38 | 0 | 0 |
| `pv_inverter.kostal.Piko3pTcp` | Kostal | kostalTcp | 38 | 0 | 0 |
| `pv_inverter.kostal.PikoBaRs485` | Kostal | kostalRs485 | 43 | 0 | 0 |
| `pv_inverter.kostal.PikoBaTcp` | Kostal | kostalTcp | 43 | 0 | 0 |
| `pv_inverter.kostal.PikoModbusSunSpecBigEndianImpl` | Kostal | modbusTcp, modbusRtu | 33 | 3 | 0 |
| `pv_inverter.kostal.PikoModbusSunSpecImpl` | Kostal | modbusTcp, modbusRtu | 33 | 3 | 0 |
| `pv_inverter.sma.SmaStp12570ModbusAll` | SMA | modbusTcp, modbusRtu | 493 | 266 | 2 |
| `pv_inverter.sma.SmaStp12570SunSpecImpl` | SMA | modbusTcp, modbusRtu | 46 | 8 | 3 |
| `pv_inverter.sma.SmaStp12570SunSpecMinimal` | SMA | modbusTcp, modbusRtu | 17 | 3 | 3 |
| `pv_inverter.sma.SmaStpxx50Minimal` | SMA | modbusTcp, modbusRtu | 8 | 2 | 2 |
| `pv_inverter.sma.SmaStpxxUs41Minimal` | SMA | modbusTcp, modbusRtu | 8 | 2 | 2 |
| `pv_inverter.sma.SmaSunnyTripowerXMinimal` | SMA | modbusTcp, modbusRtu | 7 | 2 | 2 |
| `pv_inverter.solarlog.PvInverterSolarlogImpl` | Solar-Log | modbusTcp, modbusRtu | 5 | 1 | 0 |
| `pv_inverter.solarlog.SolarLogDpmDirectMarketing` | Solar-Log | modbusTcp | 9 | 3 | 1 |
| `pv_inverter.solarlog.SolarLogPmV2PowerManagement` | Solar-Log | modbusTcp | 43 | 22 | 1 |
| `pv_inverter.solax.SolaXX3MegaForthMinimal` | SolaX | modbusRtu, modbusTcp | 30 | 3 | 2 |
| `pv_inverter.sungrow.GridConnectedCxRsRtModbus` | Sungrow | modbusTcp, modbusRtu | 172 | 75 | 3 |
| `pv_inverter.sunspec.generic.model101.v1` | SunSpec | modbusTcp, modbusRtu, modbusAscii | 73 | 22 | 3 |
| `pv_inverter.sunspec.generic.model102.v1` | SunSpec | modbusTcp, modbusRtu, modbusAscii | 73 | 22 | 3 |
| `pv_inverter.sunspec.generic.model103.v1` | SunSpec | modbusTcp, modbusRtu, modbusAscii | 73 | 22 | 3 |
| `pv_inverter.victron.VictronPvInverterImpl` | Victron | modbusTcp, modbusRtu | 13 | 0 | 0 |
| `pv_inverter.victron.VictronPvInverterViaDcChargerImpl` | Victron | modbusTcp, modbusRtu | 39 | 0 | 0 |
