package app.ether.vela.player

/** Media3 IO errors (2000–2002) and temporary HTTP failures do not justify starting another server transcode. */
internal fun transientMediaFailure(code: Int) = code in 500..599 || code in listOf(408, 429, 2000, 2001, 2002)

internal fun mediaFailureMessage(code: Int) = if (transientMediaFailure(code)) {
  "The stream is temporarily unavailable. Please try again."
} else {
  "This media could not be played. Please try again."
}

/** A 404 or 410 from the server: the item is not there (or not yet, or any more), and asking again will not change that. */
internal fun notAvailableMessage(): String = "Not available right now."

/** `Retry-After` in whole seconds, clamped to 1..15 s; 2 s when missing or not a number. */
internal fun retryAfterMillis(header: String?): Long =
  (header?.trim()?.toLongOrNull() ?: 2L).coerceIn(1L, 15L) * 1000

/** What a load error handling policy returns when the pure rules have no opinion: use the default policy. */
internal const val AUDIO_RETRY_DEFAULT = -1L

/**
 * How long the audio player waits before asking again, or null to fail now ([AUDIO_RETRY_DEFAULT]: no opinion,
 * the default policy decides). Ether keeps preparing a track for up to 90 s after the request that started
 * it, and a new request joins that preparation, so "preparing" and silence are worth waiting for. A refusal
 * (404, 410, 401, 403 and the other 4xx but 408 and 429) is final.
 * [timedOut]: no response at all (a SocketTimeoutException), so `status` is null.
 */
internal fun audioRetryDelayMs(status: Int?, retryAfterMs: Long?, mediaError: String?, waitedMs: Long,
  budgetMs: Long = 90_000, timedOut: Boolean = false): Long? {
  if (status != null && status in 400..499 && status != 408 && status != 429 &&
    mediaError != "preparing" && mediaError != "preparation_pending") return null
  val preparing = mediaError == "preparing" || mediaError == "preparation_pending"
  if (preparing || ((status == 503 || status == 429) && retryAfterMs != null)) {
    val delay = retryAfterMs ?: 2_000L
    return if (waitedMs + delay > budgetMs) null else delay
  }
  if (timedOut && status == null) return if (waitedMs < budgetMs) 1_000L else null
  return AUDIO_RETRY_DEFAULT
}

/**
 * When the load that is failing began, for the 90 s budget: `known` (from its first error) or else now minus how
 * long this attempt ran. Each loadable has its own clock, so a track that played for minutes, or a preloaded next
 * track, gets a full budget when its own load fails.
 */
internal fun audioLoadStartMs(known: Long?, nowMs: Long, loadDurationMs: Long): Long =
  known ?: (nowMs - loadDurationMs.coerceAtLeast(0))

/** The default policy's few quick retries: `defaultErrors` counts this load's errors that were not waits, this one included. */
internal fun audioDefaultRetryAllowed(defaultErrors: Int, maxRetries: Int = 3): Boolean = defaultErrors <= maxRetries

internal fun originalLostResponse(status: Int, marker: String?) =
  status == 409 && marker == "original_lost"

internal fun originalEndedEarly(positionSeconds: Double, durationSeconds: Double?) =
  durationSeconds != null && durationSeconds.isFinite() && durationSeconds > 2 && positionSeconds < durationSeconds - 2


/** Extractors can omit an unsupported video stream while retaining perfectly playable audio. */
/**
 * A file on the device (a download) has no server to fall back to, so video a decoder reports as beyond
 * its rated capabilities still counts: Media3 plays it, usually fine (1080p60 AVC on a MediaTek phone).
 * A stream refuses it instead, so the server can transcode.
 */
internal fun localMedia(scheme: String?) = scheme == "file" || scheme == "content"

internal fun missingSupportedVideo(hasTracks: Boolean, hasVideo: Boolean, supportedVideo: Boolean, expectsVideo: Boolean) =
  hasTracks && ((hasVideo && !supportedVideo) || (!hasVideo && expectsVideo))


/** External sidecars belong to the client even over a server-generated HLS/DASH path. */
internal fun localSubtitleSelection(original: Boolean, selected: PlanTrack?, clientOnly: Boolean) =
  original || clientOnly || selected?.canRenderExternal == true
