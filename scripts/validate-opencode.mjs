#!/usr/bin/env node
// Validates the .opencode skills, commands, and agents surface.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const EXPECTED_SKILLS = [
  'meta-business-context',
  'meta-competitor-discovery',
  'meta-funnel-spy',
  'meta-ad-strategy',
  'human-ad-copy',
  'scripting-and-storyboarding',
  'nano-banana-image-ad',
  'chatgpt-image-ad',
  'meta-ad-creative',
  'meta-tracking-setup',
  'meta-campaigns',
  'meta-report',
  'meta-performance-loop',
  'meta-account-audit',
  'meta-system',
];

export const EXPECTED_COMMANDS = [
  'meta-context',
  'meta-research',
  'meta-funnel',
  'meta-strategy',
  'meta-copy',
  'meta-script',
  'meta-creative',
  'meta-tracking',
  'meta-preflight',
  'meta-report',
  'meta-performance',
  'meta-audit',
  'meta-system',
  'meta-ads',
  'meta-create-paused',
  'meta-activate',
  'meta-retire',
];

export const EXPECTED_AGENTS = [
  'meta-researcher',
  'meta-evidence-reviewer',
  'meta-strategy-reviewer',
  'meta-copy-reviewer',
  'meta-script-reviewer',
  'meta-creative-reviewer',
  'meta-performance-reviewer',
  'meta-reviewer',
];

const BASE_REQUIRED_DENIES = ['edit', 'shell', 'subagent', 'external_directory', 'glob', 'grep'];
const REQUIRED_DENY_BY_AGENT = {
  'meta-researcher': BASE_REQUIRED_DENIES,
  'meta-evidence-reviewer': [...BASE_REQUIRED_DENIES, 'webfetch', 'websearch'],
  'meta-strategy-reviewer': [...BASE_REQUIRED_DENIES, 'webfetch', 'websearch'],
  'meta-copy-reviewer': [...BASE_REQUIRED_DENIES, 'webfetch', 'websearch'],
  'meta-script-reviewer': [...BASE_REQUIRED_DENIES, 'webfetch', 'websearch'],
  'meta-creative-reviewer': [...BASE_REQUIRED_DENIES, 'webfetch', 'websearch'],
  'meta-performance-reviewer': [...BASE_REQUIRED_DENIES, 'webfetch', 'websearch'],
  'meta-reviewer': [...BASE_REQUIRED_DENIES, 'webfetch', 'websearch'],
};
const REQUIRED_SECRET_READ_DENIES = ['*.env', '*.env.*', '*credentials*', '*.pem', '*.key'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

function parseFrontmatter(content) {
  if (typeof content !== 'string') return { error: 'File is empty' };
  const cleaned = content.replace(/^\uFEFF/, '');
  const match = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n([\s\S]*))?$/.exec(cleaned);
  if (!match) return { error: 'Missing YAML frontmatter (--- ... ---)' };
  let data;
  try {
    data = parse(match[1]);
  } catch (err) {
    return { error: `Malformed frontmatter YAML: ${err.message}` };
  }
  if (!isObject(data)) return { error: 'Frontmatter must be a YAML mapping' };
  return { data, body: match[2] ?? '' };
}

export function validateOpencode(rootDir = process.cwd()) {
  const root = path.resolve(rootDir);
  const errors = [];
  const warnings = [];
  const base = path.join(root, '.opencode');

  const listFiles = (dir, filter) => {
    const full = path.join(base, dir);
    if (!fs.existsSync(full)) return [];
    return fs.readdirSync(full, { withFileTypes: true }).filter(filter).map((d) => d.name);
  };

  // Skills: .opencode/skills/<id>/SKILL.md
  const skillDirPath = path.join(base, 'skills');
  const skillDirs = fs.existsSync(skillDirPath)
    ? fs.readdirSync(skillDirPath, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    : [];
  const actualSkills = new Set();
  for (const id of skillDirs) {
    const file = path.join(skillDirPath, id, 'SKILL.md');
    if (!fs.existsSync(file)) {
      errors.push(`Skill "${id}" is missing SKILL.md`);
      continue;
    }
    actualSkills.add(id);
    const parsed = parseFrontmatter(fs.readFileSync(file, 'utf8'));
    if (parsed.error) {
      errors.push(`Skill "${id}": ${parsed.error}`);
      continue;
    }
    if (!isNonEmptyString(parsed.data.name)) errors.push(`Skill "${id}": frontmatter name is required`);
    if (!isNonEmptyString(parsed.data.description)) {
      errors.push(`Skill "${id}": frontmatter description is required`);
    }
  }
  for (const id of EXPECTED_SKILLS) {
    if (!actualSkills.has(id)) errors.push(`Missing expected skill: .opencode/skills/${id}/SKILL.md`);
  }

  // Commands: .opencode/commands/<name>.md
  const commandPath = path.join(base, 'commands');
  const actualCommands = new Set(listFiles('commands', (d) => d.isFile() && d.name.endsWith('.md')).map((n) => n.slice(0, -3)));
  for (const name of actualCommands) {
    const file = path.join(commandPath, `${name}.md`);
    const content = fs.readFileSync(file, 'utf8');
    if (!isNonEmptyString(content)) {
      errors.push(`Command "${name}" is empty`);
      continue;
    }
    const parsed = parseFrontmatter(content);
    if (parsed.error) {
      errors.push(`Command "${name}": ${parsed.error}`);
      continue;
    }
    if (!isNonEmptyString(parsed.data.description)) {
      errors.push(`Command "${name}": frontmatter description is required`);
    }
    if (!isNonEmptyString(parsed.body)) errors.push(`Command "${name}" has empty body`);
  }
  for (const name of EXPECTED_COMMANDS) {
    if (!actualCommands.has(name)) errors.push(`Missing expected command: .opencode/commands/${name}.md`);
  }

  // Agents: .opencode/agents/<name>.md
  const agentPath = path.join(base, 'agents');
  const actualAgents = new Set(listFiles('agents', (d) => d.isFile() && d.name.endsWith('.md')).map((n) => n.slice(0, -3)));
  for (const name of actualAgents) {
    const file = path.join(agentPath, `${name}.md`);
    const parsed = parseFrontmatter(fs.readFileSync(file, 'utf8'));
    if (parsed.error) {
      errors.push(`Agent "${name}": ${parsed.error}`);
      continue;
    }
    if (!isNonEmptyString(parsed.data.description)) {
      errors.push(`Agent "${name}": frontmatter description is required`);
    }
    if (parsed.data.mode !== 'subagent') {
      errors.push(`Agent "${name}": frontmatter mode must be "subagent"`);
    }
    if (parsed.data.permission !== undefined) {
      errors.push(`Agent "${name}": use OpenCode V2 permissions list, not legacy permission`);
    }
    if (!Array.isArray(parsed.data.permissions)) {
      errors.push(`Agent "${name}": frontmatter permissions must be a list`);
    } else {
      parsed.data.permissions.forEach((rule, idx) => {
        if (!isObject(rule) || !isNonEmptyString(rule.action) || !isNonEmptyString(rule.resource)
          || !['allow', 'ask', 'deny'].includes(rule.effect)) {
          errors.push(`Agent "${name}": permissions[${idx}] must have action, resource, and effect allow|ask|deny`);
        }
      });
      const patternMatches = (pattern, value) =>
        pattern === value || new RegExp(
          `^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`,
        ).test(value);
      const effectiveEffect = (action, resource) => {
        let effect = null;
        for (const rule of parsed.data.permissions) {
          if (!isObject(rule)) continue;
          if (rule.action !== action && rule.action !== '*') continue;
          if (!patternMatches(rule.resource, resource)) continue;
          effect = rule.effect;
        }
        return effect;
      };
      const requiredDenies = REQUIRED_DENY_BY_AGENT[name] ?? BASE_REQUIRED_DENIES;
      for (const action of requiredDenies) {
        if (effectiveEffect(action, '*') !== 'deny') {
          errors.push(`Agent "${name}": must effectively deny ${action} with resource "*"`);
        }
      }
      for (const resource of REQUIRED_SECRET_READ_DENIES) {
        if (effectiveEffect('read', resource) !== 'deny') {
          errors.push(`Agent "${name}": must effectively deny read for "${resource}"`);
        }
      }
    }
    if (!isNonEmptyString(parsed.body)) errors.push(`Agent "${name}" has empty body`);
  }
  for (const name of EXPECTED_AGENTS) {
    if (!actualAgents.has(name)) errors.push(`Missing expected agent: .opencode/agents/${name}.md`);
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    data: {
      root,
      skills: [...actualSkills].sort(),
      commands: [...actualCommands].sort(),
      agents: [...actualAgents].sort(),
    },
  };
}

function main(argv) {
  const args = [...argv];
  let root = process.cwd();
  let json = false;
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--json') json = true;
    else if (a === '--root') root = args[++i] ?? root;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node scripts/validate-opencode.mjs [root]');
      return 0;
    } else if (!a.startsWith('-')) root = a;
    else {
      console.error(`Unknown argument: ${a}`);
      return 2;
    }
  }
  const result = validateOpencode(root);
  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const w of result.warnings) console.warn(`WARN: ${w}`);
    for (const e of result.errors) console.error(`ERROR: ${e}`);
    if (result.ok) {
      const { skills, commands, agents } = result.data;
      console.log(
        `OK: ${skills.length} skill(s), ${commands.length} command(s), ${agents.length} agent(s)`,
      );
    } else {
      console.error(`FAILED: ${result.errors.length} error(s)`);
    }
  }
  return result.ok ? 0 : 1;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) process.exit(main(process.argv.slice(2)));
