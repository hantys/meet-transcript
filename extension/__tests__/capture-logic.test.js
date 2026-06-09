import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadExtensionModule } from './helpers.js';

const logic = loadExtensionModule('capture-logic.js', 'MeetCaptureLogic');
const cleanText = (value) => (value || '').replace(/\s+/g, ' ').trim();

describe('capture-logic', () => {
  it('retorna noop para texto idêntico', () => {
    const state = logic.createCaptureState();
    state.lastSpeaker = 'João';
    state.lastText = 'Olá';
    const plan = logic.planCaptionUpdate(state, { speaker: 'João', text: 'Olá' }, cleanText);
    assert.equal(plan.type, 'noop');
  });

  it('planeja nova linha na primeira legenda', () => {
    const state = logic.createCaptureState();
    const plan = logic.planCaptionUpdate(state, { speaker: 'João', text: 'Olá' }, cleanText, 1000);
    assert.equal(plan.type, 'new_line');
    assert.equal(plan.caption.isNewLine, true);
    assert.equal(plan.caption.speaker, 'João');
    logic.applyCaptionPlan(state, plan);
    assert.equal(state.lastText, 'Olá');
    assert.equal(state.lastChangeAt, 1000);
  });

  it('planeja update para mesma fala do mesmo speaker', () => {
    const state = logic.createCaptureState();
    state.lastSpeaker = 'João';
    state.lastText = 'Olá';
    state.lastChangeAt = 500;
    const plan = logic.planCaptionUpdate(state, { speaker: 'João', text: 'Olá mundo' }, cleanText, 800);
    assert.equal(plan.type, 'update');
    assert.equal(plan.caption.isNewLine, false);
  });

  it('planeja troca de speaker com finalização da fala anterior', () => {
    const state = logic.createCaptureState();
    state.sequence = 1;
    state.lastSpeaker = 'João';
    state.lastText = 'Tchau';
    const plan = logic.planCaptionUpdate(state, { speaker: 'Maria', text: 'Oi' }, cleanText, 2000);
    assert.equal(plan.type, 'speaker_change');
    assert.equal(plan.finalize.speaker, 'João');
    assert.equal(plan.finalize.text, 'Tchau');
    assert.equal(plan.finalize.isFinal, true);
    assert.equal(plan.finalize.isNewLine, false);
    assert.equal(plan.newLine.sequence, 2);
    logic.applyCaptionPlan(state, plan);
    assert.equal(state.sequence, 2);
    assert.equal(state.lastSpeaker, 'Maria');
  });

  it('retorna noop para texto vazio após cleanText', () => {
    const state = logic.createCaptureState();
    const plan = logic.planCaptionUpdate(state, { speaker: 'João', text: '   ' }, cleanText);
    assert.equal(plan.type, 'noop');
  });

  it('applyCaptionPlan ignora plan noop', () => {
    const state = logic.createCaptureState();
    state.lastText = 'mantém';
    logic.applyCaptionPlan(state, { type: 'noop' });
    assert.equal(state.lastText, 'mantém');
  });

  it('shouldFinalizeCaption retorna false sem texto', () => {
    const state = logic.createCaptureState();
    assert.equal(logic.shouldFinalizeCaption(state, 2000, 5000), false);
  });

  it('shouldFinalizeCaption respeita janela de estabilidade', () => {
    const state = logic.createCaptureState();
    state.lastText = 'texto';
    state.lastChangeAt = 1000;
    assert.equal(logic.shouldFinalizeCaption(state, 2000, 2500), false);
    assert.equal(logic.shouldFinalizeCaption(state, 2000, 3100), true);
  });
});
