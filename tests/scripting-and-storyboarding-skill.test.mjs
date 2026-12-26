import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = path.join(root, '.opencode', 'skills', 'scripting-and-storyboarding');
const skill = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
const command = fs.readFileSync(path.join(root, '.opencode', 'commands', 'meta-script.md'), 'utf8');
const reviewer = fs.readFileSync(path.join(root, '.opencode', 'agents', 'meta-script-reviewer.md'), 'utf8');
const template = fs.readFileSync(path.join(root, 'templates', 'production-plan.template.md'), 'utf8');

test('scripting-and-storyboarding skill and references exist with workspace adaptation', () => {
  assert.match(skill, /^---\r?\nname: scripting-and-storyboarding\r?\ndescription: .+/);
  for (const ref of [
    'the-scene-framework.md',
    'scope-and-connections.md',
    'scripting-and-storyboarding-2026-reality.md',
    'templates-and-examples.md',
  ]) {
    assert.ok(fs.existsSync(path.join(skillDir, 'references', ref)), `missing reference ${ref}`);
  }
  assert.ok(fs.existsSync(path.join(skillDir, 'LICENSE.md')));
  assert.ok(fs.existsSync(path.join(skillDir, 'evals', 'evals.json')));
  assert.ok(fs.existsSync(path.join(root, 'templates', 'production-plan.template.md')));
  assert.ok(fs.existsSync(path.join(root, 'templates', 'production-plan-example.md')));
  assert.ok(fs.existsSync(path.join(root, 'scripts', 'validate-production-plan.mjs')));

  assert.match(skill, /marketing\/scripts\/<plan-slug>\/production-plan\.md/);
  assert.match(skill, /validate-production-plan\.mjs/);
  assert.match(skill, /meta-script-reviewer/);
  assert.match(skill, /context\/voice\.md/);
  assert.match(skill, /SCENE/);
  assert.match(skill, /\[VO\]/);
  assert.match(skill, /vid<#>-shot<#>/);
  assert.match(skill, /130–150 wpm|130-150 wpm/);
  assert.doesNotMatch(skill, /BRAND\.md|~\/\.claude|~\/\.hermes|idea-generation-and-ideation|scheduling-and-queue|WoopSocial publishes/i);
});

test('skill references keep the SCENE craft and avoid upstream-only paths', () => {
  const scope = fs.readFileSync(path.join(skillDir, 'references', 'scope-and-connections.md'), 'utf8');
  const scene = fs.readFileSync(path.join(skillDir, 'references', 'the-scene-framework.md'), 'utf8');
  const reality = fs.readFileSync(path.join(skillDir, 'references', 'scripting-and-storyboarding-2026-reality.md'), 'utf8');
  const examples = fs.readFileSync(path.join(skillDir, 'references', 'templates-and-examples.md'), 'utf8');
  for (const doc of [scope, scene, reality, examples]) {
    assert.doesNotMatch(doc, /\$HERMES_HOME|~\/\.hermes|outputs\/nano-banana-image-ad|BRAND\.md/);
  }
  assert.match(scope, /meta-creative/);
  assert.match(scope, /meta-campaigns/);
  assert.match(scope, /meta-tracking/);
  assert.match(scope, /meta-report/);
  assert.match(scene, /two-column AV script/i);
  assert.match(reality, /130–150 words\/minute|130-150 words\/minute/);
  assert.match(examples, /vid<#>-shot<#>/);
  assert.match(examples, /AI-previz brief/i);
});

test('meta-script command and reviewer are wired to the skill, validator, and gates', () => {
  assert.match(command, /^---\r?\ndescription: .+/);
  assert.match(command, /`scripting-and-storyboarding`/);
  assert.match(command, /validate-production-plan\.mjs/);
  assert.match(command, /meta-script-reviewer/);
  assert.match(command, /marketing\/scripts\/<plan-slug>\/production-plan\.md/);
  assert.match(command, /never create or activate campaigns|Never claim the plan approves/i);

  assert.match(reviewer, /^---\r?\ndescription: .+\r?\nmode: subagent/);
  assert.match(reviewer, /action: edit[\s\S]*?effect: deny/);
  assert.match(reviewer, /action: shell[\s\S]*?effect: deny/);
  assert.match(reviewer, /action: webfetch[\s\S]*?effect: deny/);
  assert.match(reviewer, /action: websearch[\s\S]*?effect: deny/);
  assert.match(reviewer, /action: read[\s\S]*?resource: "\*\.env"[\s\S]*?effect: deny/);
  assert.match(reviewer, /me talking/);
  assert.match(reviewer, /honesty pass/i);
  assert.match(reviewer, /PASS \| PASS_WITH_NOTES \| BLOCK/);
});

test('production plan template carries the required sections and frontmatter contract', () => {
  for (const heading of [
    '## Spine (S)',
    '## Two-Column AV Script (C)',
    '## Storyboard (E)',
    '## Shot List & Batch Plan (N)',
    '### Batch-shoot regroup (by setup)',
    '## Edit on Paper (E)',
    '## Handoff & Scope',
  ]) {
    assert.ok(template.includes(heading), `template missing ${heading}`);
  }
  for (const key of [
    'plan_id:',
    'title:',
    'strategy_id:',
    'creative_name:',
    'format_target:',
    'runtime_target_seconds:',
    'spoken_word_count:',
    'wpm_assumption:',
    'pause_allowance_seconds:',
    'estimated_runtime_seconds:',
    'total_estimated_runtime_seconds:',
  ]) {
    assert.ok(template.includes(key), `template missing ${key}`);
  }
});

test('evals JSON is valid and covers workspace workflow cases', () => {
  const evals = JSON.parse(fs.readFileSync(path.join(skillDir, 'evals', 'evals.json'), 'utf8'));
  assert.equal(evals.skill, 'scripting-and-storyboarding');
  assert.ok(Array.isArray(evals.evals));
  assert.ok(evals.evals.length >= 8);
  const text = JSON.stringify(evals);
  assert.match(text, /validate-production-plan\.mjs/);
  assert.match(text, /meta-script-reviewer/);
  assert.match(text, /marketing\/scripts\/<plan-slug>\/production-plan\.md/);
});
