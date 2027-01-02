// 唯一配置处：新域确定后只改 NEW_ORIGIN 一行（pages.dev 子域待 Token 到位创建项目后填）
window.MIGRATION_CONFIG = {
  OLD_ORIGIN: 'https://87jdystv8j-droid.github.io',
  NEW_ORIGIN: 'https://REPLACE-ME.pages.dev', // 待填：Cloudflare Pages 项目域名，禁止 *
  MAX_BYTES: 5 * 1024 * 1024
};
// 白名单：精确 key + 前缀 key（存档按账号分键）
window.MIGRATION_KEYS_EXACT = [
  'fy_users_v1',          // 本机账号表
  'fy_session_v1',        // 本机会话
  'fy_used_codes_v1',     // 本机已用卡记录
  'fy_code_owner_v1',     // 卡归属
  'fy_device_id_v1',      // 设备标识（卡认设备，必须迁）
  'fy_cardmem_v1',        // 卡密本地记忆（掩码填入用）
  'fy_cardmem_remember_v1',
  'fy_entry_draft_v1',    // 入仕草稿
  'fy_pending_newgame_v1',
  'fy_last_verify_at',
  'fy_welcome_seen',
  'fy_version_notice_v1',
  'boot_summary_v1'       // 首屏摘要卡
];
window.MIGRATION_KEY_PREFIXES = [
  'fy_v2_save_',          // 主存档 fy_v2_save_<账号> 及 _meta
  'fy_v2_save_prev_',     // 上一版备份档
  'fy_backup_before_import_',
  'fy_cloud_'             // 云同步标记
];
// 明确不迁：fy_acct_token_v1（新域重登录拉云存档）、__st_probe/__internal_probe/fy_probe_v1（探针）、test_*（内部构建）
