package app.ether.vela.player

import android.os.SystemClock
import androidx.media3.common.C
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy
import androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy
import java.net.SocketTimeoutException

/**
 * One per audio deck. A track Ether has not prepared yet can take a minute to send its first byte, and Ether
 * answers "preparing" (503, Retry-After) while it works: the player keeps asking, as the rules in
 * [audioRetryDelayMs] say, until [BUDGET_MS] after the failing load began (each loadable has its own clock). A refusal (404 and the like) fails at once.
 * Everything else keeps the default policy's few quick retries.
 */
internal class AudioLoadPolicy : DefaultLoadErrorHandlingPolicy() {
  /** One loadable's clock and its count of errors that were not waits. */
  private class Load { var startedMs: Long? = null; var defaultErrors = 0 }
  private val loads = HashMap<Long, Load>()

  /** Called (on the loading thread) when the policy asks the player to wait and ask again: Ether is preparing. */
  @Volatile var onWait: (() -> Unit)? = null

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
    val now = SystemClock.elapsedRealtime()
    val id = info.loadEventInfo.loadTaskId
    // Counted from when this loadable began waiting (its first wait-class error minus how long that attempt ran),
    // not from the item's start: a track that played for minutes still gets its waits on a fresh open.
    val load = synchronized(loads) {
      if (loads.size > 32) loads.clear()
      loads.getOrPut(id) { Load() }
    }
    val duration = info.loadEventInfo.loadDurationMs
    val waited = now - audioLoadStartMs(load.startedMs, now, duration)
    val delay = audioRetryDelayMs(http?.status, http?.retryAfterMs, http?.mediaError, waited,
      BUDGET_MS, timedOut = http == null && timeout)
    return when {
      delay == null -> C.TIME_UNSET
      delay != AUDIO_RETRY_DEFAULT -> {
        if (load.startedMs == null) load.startedMs = audioLoadStartMs(null, now, duration)
        onWait?.invoke()
        delay
      }
      // The default policy's own limit (3 retries) is lifted for the waits above, so it is applied here, to the
      // errors that were not waits.
      !audioDefaultRetryAllowed(synchronized(loads) { ++load.defaultErrors }, DEFAULT_RETRIES) -> C.TIME_UNSET
      else -> super.getRetryDelayMsFor(info)
    }
  }

  override fun onLoadTaskConcluded(loadTaskId: Long) {
    synchronized(loads) { loads.remove(loadTaskId) }
  }

  companion object {
    const val BUDGET_MS = 90_000L
    private const val DEFAULT_RETRIES = 3
  }
}
