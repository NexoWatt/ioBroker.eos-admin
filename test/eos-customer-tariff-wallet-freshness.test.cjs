'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EnergyWalletModule } = require('../ui/ems/modules/energy-wallet');

function prices(source, value, fresh) {
    const ts = Date.now();
    const stateCache = {
        'settings.dynamicTariff': { value: true, ts },
        'settings.price': { value: 0.35, ts },
        [source]: { value, ts },
    };
    if (fresh !== undefined) stateCache['tarif.currentPriceFresh'] = { value: fresh, ts };
    return new EnergyWalletModule({ namespace: 'eos-admin.0', config: {}, stateCache }, null)._prices();
}

test('wallet cannot revive an explicitly invalid tariff through fresh budget, direct, history or legacy caches', () => {
    for (const source of ['ems.budget.tariff.currentPriceEurKwh', 'tarif.preisAktuellEurProKwh',
        'historie.tariff.providerCurrentEurPerKwh', 'priceCurrent', 'tarif.priceCurrent', 'tariff.priceCurrent']) {
        for (const value of [0, -0.2, 0.28]) {
            const result = prices(source, value, false);
            assert.equal(result.dynamicTariffAvailable, false, source);
            assert.equal(result.gridImportEurPerKwh, 0.35, source);
            assert.equal(result.dynamicTariffStale, true, source);
            assert.match(result.dynamicTariffWarning, /Quelle|ungültig|aktuell/);
        }
    }
});

test('wallet retains true zero, negative prices and legacy sources without a freshness flag', () => {
    for (const fresh of [true, undefined]) {
        for (const value of [0, -0.2, 0.28]) {
            const result = prices('tarif.preisAktuellEurProKwh', value, fresh);
            assert.equal(result.dynamicTariffAvailable, true);
            assert.equal(result.gridImportEurPerKwh, value);
        }
    }
});

test('wallet integrates only observed power and falls back across PV and grid candidates', () => {
    const now = Date.now();
    const stateCache = { pvPower: { value: '2.4e3', ts: now-1000 }, gridPowerW: { value: -400, ts: now-2000 } };
    const wallet = new EnergyWalletModule({ namespace: 'eos-admin.0', config: {}, stateCache }, null);
    for (const invalid of [0, { value: null, ts: now }, { value: '', ts: now }, { value: false, ts: now },
        { value: 0, q: 128, ts: now }, { value: 0, ack: false, ts: now }, { value: 0 },
        { value: 0, ts: 'invalid' }, { value: 0, ts: now+60000 }, { value: 0, ts: now-3600000 }]) {
        stateCache['ems.budget.pvPowerW'] = invalid;
        stateCache['ems.gridPowerRawW'] = invalid;
        const sample = wallet._snapshotPower();
        assert.equal(sample.pvW, 2400);
        assert.equal(sample.gridExportW, 400);
        assert.equal(sample.diagnostics.activeSources.pv, 'pvPower');
        assert.equal(sample.diagnostics.activeSources.gridSigned, 'gridPowerW');
        assert.equal(sample.integratable, true);
    }
    stateCache['ems.budget.pvPowerW'] = { value: 0, q: 0, ts: now };
    stateCache['ems.gridPowerRawW'] = { value: 0, q: 0, ts: now };
    assert.equal(wallet._snapshotPower().pvW, 0);
    assert.equal(wallet._snapshotPower().gridExportW, 0);
    assert.equal(wallet._snapshotPower().integratable, true);
    delete stateCache.pvPower;
    stateCache['ems.budget.pvPowerW'] = { value: null, ts: now };
    assert.equal(wallet._snapshotPower().integratable, false, 'missing PV sample cannot create an accounting interval');
});
test('wallet retries a failed restore without publishing or replacing persisted balances', async () => {
    const state = new Map();
    const writes = [];
    const adapter = { config: {}, stateCache: {}, namespace: 'eos-admin.0', async getStateAsync(id) {
        if (id === 'energyWallet.month.pvKwh' && this.readError) throw Error('offline');
        return state.get(id) || null;
    }, async setStateAsync(id, obj) { writes.push(id); if (obj && typeof obj === 'object') state.set(id, obj); } };
    const wallet = new EnergyWalletModule(adapter, null);
    for (const [group, field, key] of [['today','dayKey',wallet._dayKey],['month','monthKey',wallet._monthKey],['year','yearKey',wallet._yearKey]]) {
        state.set('energyWallet.' + group + '.' + field, { val: key });
        state.set('energyWallet.' + group + '.pvKwh', { val: 45 });
        state.set('energyWallet.' + group + '.avoidedGridCostEur', { val: -2 });
    }
    adapter.readError = true;
    await wallet.init();
    await wallet.tick();
    assert.deepEqual(writes, []);
    adapter.readError = false;
    await wallet.tick();
    assert(writes.length > 0);
    for (const acc of [wallet._acc,wallet._monthAcc,wallet._yearAcc]) {
        assert.equal(acc.pvKwh,45);
        assert.equal(acc.avoidedGridCostEur,-2);
    }
});

test('wallet records signed value for solar self-use at a negative price without charging for a disabled interval', async t => {
    let now = Date.now();
    t.mock.method(Date, 'now', () => now);
    const stateCache = {};
    for (const [id, value] of Object.entries({ 'settings.dynamicTariff':true, 'tarif.currentPriceFresh':true,
        'tarif.preisAktuellEurProKwh': -0.2, pvPower: 60000, gridPowerW: 0 })) stateCache[id] = { value, ts:now };
    const adapter = {namespace:'eos-admin.0',config:{},stateCache};
    const wallet = new EnergyWalletModule(adapter,null);
    wallet._publish = async () => {};
    await wallet.tick();
    now += 60000;
    await wallet.tick();
    assert.equal(wallet._acc.localUseKwh,1);
    assert.equal(wallet._acc.avoidedGridCostEur,-0.2);
    stateCache['settings.energyWalletEnabled'] = {value:false, ts:now};
    now += 10000;await wallet.tick();
    now += 10000;
    stateCache['settings.energyWalletEnabled'] = {value:true, ts:now};
    await wallet.tick();
    assert.equal(wallet._acc.localUseKwh,1);
});
