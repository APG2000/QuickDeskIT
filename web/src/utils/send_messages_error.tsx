function extractDetail(error: any): string | null {
  const responseDetail = error?.response?.data?.detail

  if (typeof responseDetail === "string") {
    return responseDetail
  }

  if (typeof responseDetail?.message === "string") {
    return responseDetail.message
  }

  const rawMessage = error?.message

  if (typeof rawMessage === "string" && rawMessage.trim()) {
    try {
      const jsonStart = rawMessage.indexOf("{")
      if (jsonStart !== -1) {
        const jsonPart = rawMessage.slice(jsonStart)
        const parsed = JSON.parse(jsonPart)

        if (typeof parsed?.detail === "string") {
          return parsed.detail
        }

        if (typeof parsed?.detail?.message === "string") {
          return parsed.detail.message
        }
      }
    } catch {
      const match = rawMessage.match(/"detail"\s*:\s*"([^"]+)"/)
      if (match?.[1]) {
        return match[1]
      }
    }

    return rawMessage
  }

  for (const raw of [error?.body]) {
    if (typeof raw !== "string") continue

    try {
      const parsed = JSON.parse(raw)

      if (typeof parsed?.detail === "string") {
        return parsed.detail
      }

      if (typeof parsed?.detail?.message === "string") {
        return parsed.detail.message
      }
    } catch {
      const match = raw.match(/"detail"\s*:\s*"([^"]+)"/)
      if (match?.[1]) {
        return match[1]
      }
    }
  }

  return null
}

export default extractDetail