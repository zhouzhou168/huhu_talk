export class ProviderError extends Error {
  status: number
  detail: string

  constructor(message: string, status = 0, detail = "") {
    super(message)
    this.name = "ProviderError"
    this.status = status
    this.detail = detail.slice(0, 280)
  }
}

export function explainProviderError(status: number, detail: string): string {
  const text = detail.toLowerCase()
  if (
    status === 401 ||
    status === 403 ||
    status === 1004 ||
    text.includes("auth") ||
    text.includes("api key") ||
    text.includes("invalid api")
  ) {
    return "密钥没有通过。请检查 .env.local 里的 API key，保存后重新启动。"
  }
  if (status === 402 || status === 1008 || text.includes("quota") || text.includes("balance") || text.includes("credit")) {
    return "语音账户余额或额度不够。需要到服务商后台看一看。"
  }
  if (status === 429 || status === 1002 || status === 1039 || text.includes("rate")) {
    return "请求有点频繁。等十几秒再试一次。"
  }
  if (status === 2038 || text.includes("verification") || text.includes("permission")) {
    return "这个账号还不能克隆声音。MiniMax 通常需要先在平台完成认证。"
  }
  if (status === 1043 || text.includes("similarity")) {
    return "样本和稿子对不上，克隆被退回了。可以按页面上的稿子再录一次。"
  }
  if (text.includes("voice_id") && text.includes("duplicate")) {
    return "克隆编号撞上了，请再试一次。"
  }
  if (text.includes("audio") && (text.includes("format") || text.includes("duration") || text.includes("short"))) {
    return "这段音频没有通过。请用安静房间里的普通话，长度大约一分钟，格式用 m4a、mp3 或 wav。"
  }
  return "语音服务这次没有成功。可以先用预览声音，或稍后再试。"
}
