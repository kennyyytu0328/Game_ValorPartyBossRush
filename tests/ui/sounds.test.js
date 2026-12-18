import { describe, it, expect } from 'vitest';
import { SOUNDS } from '../../src/ui/audio/sounds.js';
import { soundErrors } from '../../src/ui/audio/voices.js';

const NAMES = ['preview', 'hit', 'hitCrit', 'hurt', 'ultCharge', 'ultShield', 'ultFire', 'ultMeteor', 'ultWind', 'ultSlash',
  'ultBless', 'ultNature', 'ultBlizzard', 'ultGeneric', 'comboReady', 'comboBoom', 'comboSlash', 'bossBoom', 'bossPoison',
  'bossBlock', 'bossInterrupt', 'bossRoar', 'bossHorn', 'windup', 'heal', 'shield', 'shatter', 'uiTap', 'nukeWarning', 'nukeCrash', 'valorStrike', 'plagueSpread'];
const WAVES = ['sine', 'square', 'sawtooth', 'triangle'];
const FILTERS = ['lowpass', 'highpass', 'bandpass'];
const length = (sound) => Math.max(...sound.layers.map((l) => l.at + l.dur));

describe('音色表', () => {
  it('需要的音色都有', () => { expect(Object.keys(SOUNDS).sort()).toEqual([...NAMES].sort()); });
  it.each(Object.entries(SOUNDS))('%s 的參數在合理範圍', (_name, sound) => {
    expect(sound.layers.length).toBeGreaterThanOrEqual(1);
    expect(sound.layers.length).toBeLessThanOrEqual(6);
    expect(length(sound)).toBeLessThanOrEqual(1.5);
    for (const layer of sound.layers) {
      expect(layer.at).toBeGreaterThanOrEqual(0);
      expect(layer.dur).toBeGreaterThan(0);
      expect(layer.gain).toBeGreaterThan(0);
      expect(layer.gain).toBeLessThanOrEqual(1);
      const range = layer.kind === 'tone' ? layer.freq : layer.cutoff;
      expect(layer.kind === 'tone' ? WAVES : FILTERS).toContain(layer.kind === 'tone' ? layer.wave : layer.filter);
      for (const hz of range) {
        expect(hz).toBeGreaterThanOrEqual(20);
        expect(hz).toBeLessThanOrEqual(12000);
      }
    }
  });
  it('普攻的聲音很短、很輕,而且有最小間隔', () => {
    for (const name of ['hit', 'hitCrit', 'hurt']) {
      expect(length(SOUNDS[name])).toBeLessThanOrEqual(0.15);
      expect(SOUNDS[name].minGapMs).toBeGreaterThanOrEqual(60);
      expect(SOUNDS[name].minGapMs).toBeLessThanOrEqual(150);
      for (const layer of SOUNDS[name].layers) expect(layer.gain).toBeLessThanOrEqual(0.3);
    }
  });
  it('大招與魔王重擊比普攻大聲', () => {
    const peak = (name) => Math.max(...SOUNDS[name].layers.map((l) => l.gain));
    expect(peak('bossBoom')).toBeGreaterThan(peak('hit') * 2);
    expect(peak('ultFire')).toBeGreaterThan(peak('hit') * 2);
  });
  it.each(Object.entries(SOUNDS))('每個音色都通過 soundErrors:%s', (_name, sound) => {
    expect(soundErrors(sound)).toEqual([]);
  });
  it('大招、連攜、魔王大動作會壓低音樂', () => {
    const big = Object.keys(SOUNDS).filter((n) => n.startsWith('ult')).concat(['comboBoom', 'comboSlash', 'bossBoom', 'bossRoar', 'bossHorn']);
    for (const name of big) expect(SOUNDS[name].duck, name).toBe(true);
    for (const name of ['hit', 'hitCrit', 'hurt', 'uiTap', 'windup', 'heal', 'shield', 'preview']) expect(SOUNDS[name].duck, name).toBeFalsy();
  });
  it('普攻類殘響很少,大招類有殘響', () => {
    const maxSend = (name) => Math.max(...SOUNDS[name].layers.map((l) => l.send ?? 0));
    for (const name of ['hit', 'hitCrit', 'hurt', 'uiTap', 'windup']) expect(maxSend(name), name).toBeLessThanOrEqual(0.15);
    const wet = Object.keys(SOUNDS).filter((n) => n.startsWith('ult') || n.startsWith('combo'))
      .concat(['bossBoom', 'bossRoar', 'bossHorn', 'heal', 'shield']);
    for (const name of wet) {
      expect(maxSend(name), name).toBeGreaterThanOrEqual(0.3);
      expect(maxSend(name), name).toBeLessThanOrEqual(0.6);
    }
  });
  it('魔王咆哮與號角是銅管音色(多聲部鋸齒波 + 濾波)', () => {
    for (const name of ['bossRoar', 'bossHorn']) {
      const brassy = SOUNDS[name].layers.filter((l) => l.kind === 'tone' && l.wave === 'sawtooth' && (l.unison ?? 1) >= 2 && l.filter === 'lowpass');
      expect(brassy.length, name).toBeGreaterThan(0);
    }
  });
  it('preview 的第一個 layer 是 tone', () => { expect(SOUNDS.preview.layers[0].kind).toBe('tone'); });
  it('ultMeteor 的聲音在畫面消失(0.85 秒)前結束', () => {
    expect(length(SOUNDS.ultMeteor)).toBeLessThanOrEqual(0.85);
  });
});
