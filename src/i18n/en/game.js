// Game-layer and save text: result badges, failure advice, coach prompts, save-code errors, sound labels.
export default {
  'badge.mvp': '👑 MVP',
  'badge.dps': '⚔ Top Damage',
  'badge.support': '💚 Top Support',
  'badge.tank': '🛡 Top Tank',
  'badge.interrupt': '⚡ Top Interrupter',
  'badge.crit': '💥 Crit King',

  'advice.minion': 'The minions stayed alive way too long. Click a minion to focus it, then wipe them out with area attacks!',
  'advice.sealName': 'seal',
  'advice.sealCleanse': 'When a teammate gets locked up by "{name}", use a Cleanse skill to free them!',
  'advice.sealSwap': 'This boss\'s "{name}" needs {label}. Bring a hero who has {label}!',
  'advice.ability': 'Nobody answered "{name}" at {time}s with {label}. Save {hero}\'s "{skill}" until the cast bar shows up!',
  'advice.abilitySwap': 'This boss\'s "{name}" needs {label}. Bring a hero who has {label}!',
  'advice.healDeath': 'Health drops fast after "{name}". The moment the cast ends, use {hero}\'s "{skill}"!',
  'advice.healDeathSwap': 'This boss\'s "{name}" needs {label}. Bring a hero who has {label}!',
  'advice.nuke': 'When the Tidal Wave comes, is the whole team defending together?',
  'advice.bossShield': 'You didn\'t break the boss\'s shield in time. When it appears, fire off your big skills together!',
  'advice.noHealing': 'Your team doesn\'t have enough healing. Try bringing a hero who can heal!',
  'advice.formation': 'The boss hits hard after it powers up. Could a sturdier formation hold out?',
  'advice.fallback': 'So close! Try again, or upgrade some skills first.',

  'coach.focus': 'Click a minion so the whole team hits it first!',
  'coach.press': 'Press {hero}\'s "{skill}" now!',

  'save.importError.format': 'That save code looks wrong. Make sure you copied all of it.',
  'save.importError.checksum': 'Looks like a few characters are missing or mistyped. Copy the code again.',
  'save.importError.version': 'This save code is from a newer version of the game. Please update the game first.',
  'save.importError.invalid': 'This save code can\'t be used.',
  'save.importError.tooLong': 'That code is too long. Check what you pasted.',

  'sound.level.0': 'Off',
  'sound.level.1': 'Low',
  'sound.level.2': 'Mid',
  'sound.level.3': 'High',
  'toggle.on': 'On',
  'toggle.off': 'Off',
};
