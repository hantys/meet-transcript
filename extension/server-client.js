/**
 * Cliente HTTP para o servidor local — testável com fetch mockado.
 */
(function initServerClient(global) {
  function createServerClient(serverUrl, fetchImpl) {
    const fetchFn = fetchImpl || global.fetch;

    async function apiRequest(path, options = {}) {
      const response = await fetchFn(`${serverUrl}${path}`, {
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options,
      });

      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error || `HTTP ${response.status}`);
      }
      return body;
    }

    async function checkServer() {
      try {
        const data = await apiRequest('/health');
        return { online: true, db: data.db };
      } catch {
        return { online: false };
      }
    }

    async function startMeeting({ url, meetCode, title }) {
      const data = await apiRequest('/meetings', {
        method: 'POST',
        body: JSON.stringify({ url, meetCode, title }),
      });
      return data.meetingId;
    }

    async function endMeeting(meetingId) {
      await apiRequest(`/meetings/${meetingId}/end`, { method: 'POST', body: '{}' });
    }

    async function saveCaptionLine({ meetingId, sequence, speaker, text, isFinal }) {
      await apiRequest('/captions', {
        method: 'POST',
        body: JSON.stringify({ meetingId, sequence, speaker, text, isFinal }),
      });
    }

    async function updateCaptionLine({ meetingId, text, isFinal }) {
      await apiRequest('/captions/last', {
        method: 'PATCH',
        body: JSON.stringify({ meetingId, text, isFinal }),
      });
    }

    return {
      apiRequest,
      checkServer,
      startMeeting,
      endMeeting,
      saveCaptionLine,
      updateCaptionLine,
    };
  }

  global.MeetServerClient = { createServerClient };
})(typeof globalThis !== 'undefined' ? globalThis : window);
