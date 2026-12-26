import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  validateOpencode,
  EXPECTED_SKILLS,
  EXPECTED_COMMANDS,
  EXPECTED_AGENTS,
} from '../scripts/validate-opencode.mjs';

const SAFE_PERMISSIONS = `permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: shell
    resource: "*"
    effect: deny
  - action: webfetch
    resource: "*"
    effect: deny
  - action: websearch
    resource: "*"
    effect: deny
  - action: subagent
    resource: "*"
    effect: deny
  - action: external_directory
    resource: "*"
    effect: deny
  - action: read
    resource: "*"
    effect: allow
  - action: read
    resource: "*.env"
    effect: deny
  - action: read
    resource: "*.env.*"
    effect: deny
  - action: read
    resource: "*credentials*"
    effect: deny
  - action: read
    resource: "*.pem"
    effect: deny
  - action: read
    resource: "*.key"
    effect: deny
  - action: glob
    resource: "*"
    effect: deny
  - action: grep
    resource: "*"
    effect: deny`;

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode-'));
  for (const skill of EXPECTED_SKILLS) {
    const dir = path.join(root, '.opencode', 'skills', skill);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'SKILL.md'),
      `---\nname: ${skill}\ndescription: Test description for ${skill}\n---\n\n# ${skill}\n\nBody.\n`,
    );
  }
  const commandsDir = path.join(root, '.opencode', 'commands');
  fs.mkdirSync(commandsDir, { recursive: true });
  for (const cmd of EXPECTED_COMMANDS) {
    fs.writeFileSync(
      path.join(commandsDir, `${cmd}.md`),
      `---\ndescription: Test command ${cmd}\n---\n\n# /${cmd}\n\nDo the thing with $ARGUMENTS.\n`,
    );
  }
  const agentsDir = path.join(root, '.opencode', 'agents');
  fs.mkdirSync(agentsDir, { recursive: true });
  for (const agent of EXPECTED_AGENTS) {
    fs.writeFileSync(
      path.join(agentsDir, `${agent}.md`),
      `---\ndescription: Test agent ${agent}\nmode: subagent\n${SAFE_PERMISSIONS}\n---\n\nAgent instructions.\n`,
    );
  }
  return root;
}

test('valid .opencode fixture passes', () => {
  const root = makeFixture();
  const res = validateOpencode(root);
  assert.equal(res.ok, true, res.errors.join('; '));
  assert.equal(res.data.skills.length, EXPECTED_SKILLS.length);
  assert.equal(res.data.commands.length, EXPECTED_COMMANDS.length);
  assert.equal(res.data.agents.length, EXPECTED_AGENTS.length);
});

test('missing expected skill fails', () => {
  const root = makeFixture();
  fs.rmSync(path.join(root, '.opencode', 'skills', 'meta-report'), { recursive: true, force: true });
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Missing expected skill/.test(e) && /meta-report/.test(e)));
});

test('missing account audit skill and command fail', () => {
  const root = makeFixture();
  fs.rmSync(path.join(root, '.opencode', 'skills', 'meta-account-audit'), { recursive: true, force: true });
  fs.rmSync(path.join(root, '.opencode', 'commands', 'meta-audit.md'), { force: true });
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Missing expected skill/.test(e) && /meta-account-audit/.test(e)));
  assert.ok(res.errors.some((e) => /Missing expected command/.test(e) && /meta-audit/.test(e)));
});

test('missing human-ad-copy skill, meta-copy command, and copy reviewer fail', () => {
  const root = makeFixture();
  fs.rmSync(path.join(root, '.opencode', 'skills', 'human-ad-copy'), { recursive: true, force: true });
  fs.rmSync(path.join(root, '.opencode', 'commands', 'meta-copy.md'), { force: true });
  fs.rmSync(path.join(root, '.opencode', 'agents', 'meta-copy-reviewer.md'), { force: true });
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Missing expected skill/.test(e) && /human-ad-copy/.test(e)));
  assert.ok(res.errors.some((e) => /Missing expected command/.test(e) && /meta-copy/.test(e)));
  assert.ok(res.errors.some((e) => /Missing expected agent/.test(e) && /meta-copy-reviewer/.test(e)));
});

test('missing scripting-and-storyboarding skill, meta-script command, and script reviewer fail', () => {
  const root = makeFixture();
  fs.rmSync(path.join(root, '.opencode', 'skills', 'scripting-and-storyboarding'), { recursive: true, force: true });
  fs.rmSync(path.join(root, '.opencode', 'commands', 'meta-script.md'), { force: true });
  fs.rmSync(path.join(root, '.opencode', 'agents', 'meta-script-reviewer.md'), { force: true });
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Missing expected skill/.test(e) && /scripting-and-storyboarding/.test(e)));
  assert.ok(res.errors.some((e) => /Missing expected command/.test(e) && /meta-script/.test(e)));
  assert.ok(res.errors.some((e) => /Missing expected agent/.test(e) && /meta-script-reviewer/.test(e)));
});

test('missing nano-banana skill and creative reviewer fail', () => {
  const root = makeFixture();
  fs.rmSync(path.join(root, '.opencode', 'skills', 'nano-banana-image-ad'), { recursive: true, force: true });
  fs.rmSync(path.join(root, '.opencode', 'agents', 'meta-creative-reviewer.md'), { force: true });
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Missing expected skill/.test(e) && /nano-banana-image-ad/.test(e)));
  assert.ok(res.errors.some((e) => /Missing expected agent/.test(e) && /meta-creative-reviewer/.test(e)));
});

test('missing chatgpt-image-ad skill fails', () => {
  const root = makeFixture();
  fs.rmSync(path.join(root, '.opencode', 'skills', 'chatgpt-image-ad'), { recursive: true, force: true });
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Missing expected skill/.test(e) && /chatgpt-image-ad/.test(e)));
});

test('missing meta-retire command fails', () => {
  const root = makeFixture();
  fs.rmSync(path.join(root, '.opencode', 'commands', 'meta-retire.md'), { force: true });
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Missing expected command/.test(e) && /meta-retire/.test(e)));
});

test('skill missing frontmatter fields fails', () => {
  const root = makeFixture();
  fs.writeFileSync(
    path.join(root, '.opencode', 'skills', 'meta-ad-strategy', 'SKILL.md'),
    '---\nname: meta-ad-strategy\n---\n\nBody\n',
  );
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /meta-ad-strategy/.test(e) && /description/.test(e)));
});

test('skill missing frontmatter fails', () => {
  const root = makeFixture();
  fs.writeFileSync(
    path.join(root, '.opencode', 'skills', 'meta-ad-creative', 'SKILL.md'),
    '# No frontmatter\n',
  );
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /meta-ad-creative/.test(e) && /frontmatter/i.test(e)));
});

test('missing or empty command fails', () => {
  const root = makeFixture();
  fs.rmSync(path.join(root, '.opencode', 'commands', 'meta-tracking.md'));
  fs.writeFileSync(path.join(root, '.opencode', 'commands', 'meta-report.md'), '');
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Missing expected command/.test(e) && /meta-tracking/.test(e)));
  assert.ok(res.errors.some((e) => /Command "meta-report" is empty/.test(e)));
});

test('command requires frontmatter description', () => {
  const root = makeFixture();
  fs.writeFileSync(
    path.join(root, '.opencode', 'commands', 'meta-system.md'),
    'Use the meta-system skill for $ARGUMENTS.\n',
  );
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Command "meta-system"/.test(e) && /frontmatter/i.test(e)));
});

test('agent requires mode subagent and nonempty body', () => {
  const root = makeFixture();
  fs.writeFileSync(
    path.join(root, '.opencode', 'agents', 'meta-reviewer.md'),
    `---\ndescription: Reviewer\nmode: primary\n${SAFE_PERMISSIONS}\n---\n\nReview.\n`,
  );
  fs.writeFileSync(
    path.join(root, '.opencode', 'agents', 'meta-researcher.md'),
    `---\ndescription: Researcher\nmode: subagent\n${SAFE_PERMISSIONS}\n---\n\n   \n`,
  );
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /meta-reviewer/.test(e) && /subagent/.test(e)));
  assert.ok(res.errors.some((e) => /meta-researcher/.test(e) && /empty body/.test(e)));
});

test('agent read-only deny rules are enforced', () => {
  const root = makeFixture();
  const unsafe = SAFE_PERMISSIONS
    .replace(/  - action: subagent\n    resource: "\*"\n    effect: deny\n/, '')
    .replace(/  - action: read\n    resource: "\*\.env"\n    effect: deny\n/, '')
    .replace(/  - action: read\n    resource: "\*\.env\.\*"\n    effect: deny\n/, '');
  fs.writeFileSync(
    path.join(root, '.opencode', 'agents', 'meta-researcher.md'),
    `---\ndescription: Researcher\nmode: subagent\n${unsafe}\n---\n\nResearch only.\n`,
  );
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /meta-researcher/.test(e) && /deny subagent/.test(e)));
  assert.ok(res.errors.some((e) => /meta-researcher/.test(e) && /\*\.env/.test(e)));
});

test('legacy permission field and unsafe allow override fail', () => {
  const root = makeFixture();
  fs.writeFileSync(
    path.join(root, '.opencode', 'agents', 'meta-reviewer.md'),
    `---\ndescription: Reviewer\nmode: subagent\npermission:\n  edit: deny\n---\n\nReview.\n`,
  );
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /legacy permission/.test(e)));
  assert.ok(res.errors.some((e) => /permissions must be a list/.test(e)));
});

test('conflicting allow rule after required deny is rejected', () => {
  const root = makeFixture();
  const conflicting = `${SAFE_PERMISSIONS}
  - action: edit
    resource: "*"
    effect: allow
  - action: read
    resource: "*"
    effect: allow
`;
  fs.writeFileSync(
    path.join(root, '.opencode', 'agents', 'meta-reviewer.md'),
    `---\ndescription: Reviewer\nmode: subagent\n${conflicting}\n---\n\nReview only.\n`,
  );
  const res = validateOpencode(root);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /meta-reviewer/.test(e) && /effectively deny edit/.test(e)));
  assert.ok(res.errors.some((e) => /meta-reviewer/.test(e) && /effectively deny read/.test(e)));
});
