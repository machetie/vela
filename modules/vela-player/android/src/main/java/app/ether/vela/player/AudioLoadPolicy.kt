package app.ether.vela.player

import android.os.SystemClock
import androidx.media3.common.C
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy
import androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy
import java.net.SocketTimeoutException

/**
 * One per audio deck. A track Ether has not prepared yet can take a minute to send its first byte, and Ether
 * answers "preparing" (503, Retry-After) while it works: the player keeps asking, as the rules in
 * [audioRetryDelayMs] say, until [BUDGET_MS] after the load began. A refusal (404 and the like) fails at once.
 * Everything else keeps the default policy's few quick retries.
 */
internal class AudioLoadPolicy : DefaultLoadErrorHandlingPolicy() {
  @Volatile private var startedMs = SystemClock.elapsedRealtime()

  /** Called (on the loading thread) when the policy asks the player to wait and ask again: Ether is preparing. */
  @Volatile var onWait: (() -> Unit)? = null

  /** A new load (or the player moving on to another item): the wait is counted from here. */
  fun start() { startedMs = SystemClock.elapsedRealtime() }

  override fun getMinimumLoadableRetryCount(dataType: Int): Int = 1000

  override fun getRetryDelayMsFor(info: LoadErrorHandlingPolicy.LoadErrorInfo): Long {
    var cause: Throwable? = info.exception
    var http: MediaHttpFailure? = null
    var timeout = false
    var depth = 0
    while (cause != null && depth++ < 8) {
      if (cause is MediaHttpFailure) { http = cause; break }
      if (cause is SocketTimeoutException) timeout = true
      cause = cause.cause
    }
    val waited = SystemClock.elapsedRealtime() - startedMs
    val delay = audioRetryDelayMs(http?.status, http?.retryAfterMs, http?.mediaError, waited,
      BUDGET_MS, timedOut = http == null && timeout)
    return when {
      delay == null -> C.TIME_UNSET
      delay != AUDIO_RETRY_DEFAULT -> { onWait?.invoke(); delay }
      // The default policy's own limit (3 retries) is lifted for the waits above, so it is applied here.
      info.errorCount > DEFAULT_RETRIES -> C.TIME_UNSET
      else -> super.getRetryDelayMsFor(info)
    }
  }

  companion object {
    const val BUDGET_MS = 90_000L
    private const val DEFAULT_RETRIES = 3
  }
}
