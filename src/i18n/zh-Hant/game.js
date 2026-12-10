// Game-layer and save text: result badges, failure advice, coach prompts, save-code errors, sound labels.
export default {
  'badge.mvp': '👑 MVP',
  'badge.dps': '⚔ 輸出王',
  'badge.support': '💚 補盾王',
  'badge.tank': '🛡 鋼鐵坦',
  'badge.interrupt': '⚡ 打斷王',
  'badge.crit': '💥 暴擊王',

  'advice.minion': '小怪留在場上太久了。點小怪集火,再用範圍技能清掉牠們!',
  'advice.sealName': '封印',
  'advice.sealCleanse': '隊友被【{name}】關住時,用解除狀態的技能把他救出來!',
  'advice.sealSwap': '這隻王的【{name}】需要{label}。換一隻會{label}的英雄上場吧!',
  'advice.ability': '第 {time} 秒的【{name}】沒有被{label}。試著把{hero}的【{skill}】留到讀條出現再用!',
  'advice.abilitySwap': '這隻王的【{name}】需要{label}。換一隻會{label}的英雄上場吧!',
  'advice.healDeath': '【{name}】之後血掉得太快。讀條一結束,馬上用{hero}的【{skill}】!',
  'advice.healDeathSwap': '這隻王的【{name}】需要{label}。換一隻會{label}的英雄上場吧!',
  'advice.nuke': '巨浪來的時候,全隊有一起防守嗎?',
  'advice.bossShield': '魔王的護盾沒有及時打破。護盾出現時把大招一起放出來!',
  'advice.noHealing': '隊伍的補血不夠。帶一隻會治療的英雄試試看!',
  'advice.formation': '魔王變強後打得很痛,守一點的陣形會不會撐得住?',
  'advice.fallback': '差一點點!再試一次,或先去升級技能。',

  'coach.focus': '點一下小怪,全隊先打牠!',
  'coach.press': '現在按{hero}的【{skill}】!',

  'save.importError.format': '存檔碼的格式不對,請確認有完整複製。',
  'save.importError.checksum': '存檔碼好像少了或打錯了幾個字,請重新複製一次。',
  'save.importError.version': '這個存檔碼來自比較新的遊戲版本,請先更新遊戲。',
  'save.importError.invalid': '這個存檔碼的內容無法使用。',
  'save.importError.tooLong': '存檔碼太長了,請確認貼上的內容。',

  'sound.level.0': '關',
  'sound.level.1': '小',
  'sound.level.2': '中',
  'sound.level.3': '大',
  'toggle.on': '開',
  'toggle.off': '關',
};
