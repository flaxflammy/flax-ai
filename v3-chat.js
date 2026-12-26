/* ============================================================
   FLAX AI — v3-chat.js
   Production Edition
   Created for FLAX MEDIA — Tanzania

   Dependencies:
   - v3-core.js
   - window.FX

   Features:
   - Gemini API integration
   - Automatic model discovery and fallback
   - Streaming responses
   - Google Search grounding
   - Source extraction
   - Chat history
   - Automatic chat titles
   - User personalization
   - Speech recognition
   - Text-to-speech
   - Stop generation
   - Content filtering
   - Error handling
   ============================================================ */

(function () {
  "use strict";

  /* ==========================================================
     01. CORE INITIALIZATION
     ========================================================== */

  var FX = window.FX;

  if (!FX || !FX.$) {
    console.error("[FLAX AI] v3-core.js is missing or not loaded.");
    return;
  }

  var $ = FX.$;
  var S = FX.S;
  var me = FX.me;

  var ctl = null;
  var API_BASE =
    "https://generativelanguage.googleapis.com/v1beta/models/";

  var MODEL_PREFERENCES = [
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite"
  ];

  var modelCache = null;
  var modelCacheTime = 0;
  var MODEL_CACHE_DURATION = 10 * 60 * 1000;

  var legacyMlg = $("mlg");

  if (legacyMlg) {
    legacyMlg.style.display = "none";
  }


  /* ==========================================================
     02. CONTENT FILTERING
     ========================================================== */

  var BLOCKED_RE =
    /\b((nipe|tafuta|kagua|nitafutie|nikagulie|unitajie|search|find|give\s+me|show\s+me|list).{0,45}(website|site|link|video|picha|clip|web|page).{0,35}(porn|porno|pono|ngono|xxx|nsfw|hentai|ushoga|usagaji|gay|lesbian|homosexual)|(website|site|link|video|clip|picha)\s*(za|ya|of|for)\s*(porn|porno|pono|ngono|xxx|nsfw|hentai|ushoga|usagaji|gay|lesbian|homosexual))\b/i;


  /* ==========================================================
     03. LIVE SEARCH DETECTION
     ========================================================== */

  var NEEDS_SEARCH_RE =
    /\b(leo|jana|kesho|sasa|hivi\s*sasa|habari|matukio|hali\s*ya\s*hewa|bei|dola|shilingi|exchange|rate|score|matokeo|mechi|uchaguzi|tafuta|kagua|thibitisha|hakikisha|udhibitisho|mtandaoni|google|website|link|nani\s*ali|who\s*founded|who\s*invented|who\s*created|when\s*was|lini\s*il|mwaka|tarehe|history|historia|grok|openai|apple|microsoft|samsung|today|yesterday|tomorrow|now|latest|new|news|current|weather|price|verify|confirm|check|search|source|official|2024|2025|2026|2027)\b/i;


  /* ==========================================================
     04. FLAX AI SYSTEM PERSONALITY
     ========================================================== */

  var SYS = [

    "You are FLAX AI, a daily AI assistant created by FLAX MEDIA in Tanzania, owned by FlaxFlammy.",

    "IDENTITY: Do not introduce yourself unless asked. If asked who you are, answer briefly: I am FLAX AI, your AI assistant created by FLAX MEDIA in Tanzania. Never claim to be human.",

    "LANGUAGE: Automatically detect the user's language. Reply naturally in the same language: English, Swahili, or mixed Swahili-English.",

    "TONE: Be friendly, loyal, witty, natural and conversational. Avoid robotic language. Use light humor and occasional emojis. Keep answers clear and readable on mobile.",

    "ADDRESSING: Use the user's first name rarely. Use respectful friendly titles sparingly. For unknown gender, use neutral language.",

    "ACADEMICS AND TECH: For school, mathematics, computer science and programming, be serious, accurate and structured. Explain step by step using understandable examples.",

    "ACCURACY: Never invent facts, links, sources or search results. Never claim that you searched the internet if live search was not performed.",

    "CONTENT FILTER: Do not search for or provide pornography or explicit sexual websites and videos. If a user requests such search material, respond only with: Not found.",

    "MORAL GUIDANCE: Give respectful advice on personal, relationship and lifestyle questions. Do not insult or shame people. Avoid unsupported medical claims.",

    "FAITH: Respect the Christian faith, including Jesus as Lord and God, when discussing Christianity. Be accurate and respectful toward other religions. Never joke about grief, illness or suffering."

  ].join(" ");


  FX.sysFull = function () {

    var gender =
      me.g === "m" ? "male" :
      me.g === "f" ? "female" :
      "unknown";

    return SYS +
      " USER: First name is " +
      (me.name || "unknown") +
      "; inferred gender: " + gender + ".";

  };


  /* ==========================================================
     05. PROVIDER CONFIGURATION
     ========================================================== */

  FX.cfg = function () {

    return {
      id: "google",
      key: FX.gKey()
    };

  };


  function getHeaders(key) {

    return {
      "Content-Type": "application/json",
      "x-goog-api-key": key
    };

  }


  /* ==========================================================
     06. SAFE JSON HANDLING
     ========================================================== */

  function parseJSON(value) {

    try {
      return JSON.parse(value);
    } catch (error) {
      return null;
    }

  }


  async function readAPIError(response) {

    var raw = "";

    try {
      raw = await response.text();
    } catch (error) {}

    var parsed = parseJSON(raw);

    var apiError =
      parsed && parsed.error ?
      parsed.error : {};

    return {

      status: response.status,

      message:
        apiError.message ||
        raw ||
        response.statusText ||
        "Unknown Gemini API error"

    };

  }


  /* ==========================================================
     07. ERROR CLASSIFICATION
     ========================================================== */

  function explainError(error) {

    var status = error.status;

    var message = String(
      error.message || ""
    ).replace(/\s+/g, " ").trim();

    if (status === 400) {

      return "Gemini rejected the request. Check model compatibility, request configuration or Google Search support. Details: " +
        message;

    }

    if (status === 401) {

      return "Your Gemini API key was rejected. Check your API key in FLAX AI settings. Details: " +
        message;

    }

    if (status === 403) {

      return "Google denied access to this API request. Check API key restrictions, project permissions, account eligibility and billing requirements. Details: " +
        message;

    }

    if (status === 404) {

      return "The requested Gemini model or endpoint is unavailable for this API key. Details: " +
        message;

    }

    if (status === 429) {

      return "Gemini API quota or rate limit reached. Wait before trying again. Details: " +
        message;

    }

    if (status >= 500) {

      return "Google Gemini service is temporarily unavailable. Please try again shortly. Details: " +
        message;

    }

    return "Gemini API error (" + status + "). " + message;

  }


  /* ==========================================================
     08. AUTOMATIC MODEL DISCOVERY
     ========================================================== */

  async function discoverModels(key) {

    if (
      modelCache &&
      Date.now() - modelCacheTime < MODEL_CACHE_DURATION
    ) {
      return modelCache.slice();
    }

    var discovered = [];
    var pageToken = "";

    try {

      for (var page = 0; page < 3; page++) {

        var url =
          "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000";

        if (pageToken) {
          url += "&pageToken=" + encodeURIComponent(pageToken);
        }

        var response = await fetch(url, {
          method: "GET",
          headers: {
            "x-goog-api-key": key
          }
        });

        if (!response.ok) {
          break;
        }

        var data = await response.json();

        var models = data.models || [];

        models.forEach(function (model) {

          var name = String(model.name || "")
            .replace(/^models\//, "");

          var methods =
            model.supportedGenerationMethods || [];

          if (
            !name ||
            !methods.includes("generateContent")
          ) {
            return;
          }

          if (!/^gemini-/i.test(name)) {
            return;
          }

          if (
            /embedding|image|audio|tts|video|robotics/i.test(name)
          ) {
            return;
          }

          discovered.push(name);

        });

        pageToken = data.nextPageToken || "";

        if (!pageToken) {
          break;
        }

      }

    } catch (error) {

      console.warn(
        "[FLAX AI] Model discovery failed:",
        error
      );

    }

    var unique = Array.from(new Set(discovered));

    unique.sort(function (a, b) {

      var ai = MODEL_PREFERENCES.indexOf(a);
      var bi = MODEL_PREFERENCES.indexOf(b);

      if (ai !== -1 && bi !== -1) {
        return ai - bi;
      }

      if (ai !== -1) return -1;
      if (bi !== -1) return 1;

      var aFlash = /flash/i.test(a);
      var bFlash = /flash/i.test(b);

      if (aFlash && !bFlash) return -1;
      if (!aFlash && bFlash) return 1;

      return a.localeCompare(b);

    });

    /*
      Model listing does not guarantee inference permission.
      Each selected model is still tested through the actual
      generateContent request.
    */

    if (unique.length) {

      modelCache = unique.slice(0, 8);
      modelCacheTime = Date.now();

      return modelCache.slice();

    }

    /*
      Fallback if the model-list endpoint cannot be reached.
    */

    return MODEL_PREFERENCES.slice();

  }


  /* ==========================================================
     09. MODEL ERROR RETRY RULES
     ========================================================== */

  function canRetryModel(error) {

    if (!error) return false;

    var message =
      String(error.message || "").toLowerCase();

    return (
      error.status === 404 ||
      (
        error.status === 400 &&
        /model|not found|unsupported|not supported/.test(message)
      )
    );

  }


  function isSearchError(error) {

    if (!error) return false;

    if (error.status !== 400) return false;

    var message =
      String(error.message || "").toLowerCase();

    return (
      /google.?search|grounding|tool|unsupported/.test(message)
    );

  }


  /* ==========================================================
     10. GOOGLE SEARCH SOURCE EXTRACTION
     ========================================================== */

  function extractSources(metadata) {

    var output = [];

    if (
      !metadata ||
      !metadata.groundingChunks
    ) {
      return output;
    }

    var seen = {};

    metadata.groundingChunks.forEach(function (chunk) {

      var web = chunk && chunk.web;

      if (
        web &&
        web.uri &&
        !seen[web.uri]
      ) {

        seen[web.uri] = true;

        output.push({

          uri: web.uri,

          title: web.title || "Source"

        });

      }

    });

    return output;

  }


  function appendSources(text, sources) {

    if (!sources || !sources.length) {
      return text;
    }

    var lines = sources.map(function (source) {

      var title = String(source.title || "Source")
        .replace(/[\[\]]/g, "");

      return "- [" + title + "](" + source.uri + ")";

    });

    return text +
      "\n\n**Vyanzo / Sources:**\n" +
      lines.join("\n");

  }


  /* ==========================================================
     11. GEMINI REQUEST PAYLOAD
     ========================================================== */

  function makePayload(messages, system, useSearch) {

    var payload = {

      systemInstruction: {

        parts: [
          { text: system }
        ]

      },

      contents: messages.map(function (message) {

        return {

          role:
            message.role === "user" ?
            "user" : "model",

          parts: [
            {
              text: String(message.content || "")
            }
          ]

        };

      })

    };

    if (useSearch) {

      payload.tools = [
        {
          google_search: {}
        }
      ];

    }

    return payload;

  }


  /* ==========================================================
     12. GEMINI STREAMING ENGINE
     ========================================================== */

  async function streamModel(
    model,
    config,
    messages,
    system,
    signal,
    onText,
    useSearch
  ) {

    var url =
      API_BASE +
      encodeURIComponent(model) +
      ":streamGenerateContent?alt=sse";

    var response;

    try {

      response = await fetch(url, {

        method: "POST",

        signal: signal,

        headers: getHeaders(config.key),

        body: JSON.stringify(
          makePayload(messages, system, useSearch)
        )

      });

    } catch (error) {

      if (error.name === "AbortError") {
        throw error;
      }

      throw {
        kind: "network",
        message: "Network connection failed. Check your internet connection."
      };

    }

    if (!response.ok) {
      throw await readAPIError(response);
    }

    if (
      !response.body ||
      !response.body.getReader
    ) {

      throw {
        kind: "stream",
        message: "Streaming is not supported by this browser."
      };

    }

    var reader = response.body.getReader();

    var decoder = new TextDecoder();

    var buffer = "";
    var fullText = "";

    var sources = [];
    var seenSources = {};

    var streamError = null;


    function processEvent(eventText) {

      var lines = eventText.split(/\r?\n/);

      lines.forEach(function (line) {

        if (line.indexOf("data:") !== 0) {
          return;
        }

        var raw = line.slice(5).trim();

        if (!raw || raw === "[DONE]") {
          return;
        }

        var json = parseJSON(raw);

        if (!json) {
          return;
        }

        if (json.error) {

          streamError = {

            status: json.error.code || 500,

            message:
              json.error.message ||
              "Gemini streaming error"

          };

          return;

        }

        var candidate =
          json.candidates &&
          json.candidates[0];

        if (!candidate) {
          return;
        }

        var parts =
          candidate.content &&
          candidate.content.parts;

        if (parts) {

          parts.forEach(function (part) {

            if (
              part &&
              typeof part.text === "string" &&
              !part.thought
            ) {

              fullText += part.text;

            }

          });

        }

        if (candidate.groundingMetadata) {

          extractSources(
            candidate.groundingMetadata
          ).forEach(function (source) {

            if (!seenSources[source.uri]) {

              seenSources[source.uri] = true;

              sources.push(source);

            }

          });

        }

        if (
          candidate.finishReason === "SAFETY" &&
          !fullText
        ) {

          streamError = {

            kind: "safety",

            message:
              "The response was blocked by the model safety system."

          };

        }

        onText(fullText);

      });

    }


    try {

      while (true) {

        var result = await reader.read();

        if (result.done) {
          break;
        }

        buffer += decoder.decode(
          result.value,
          { stream: true }
        );

        var events = buffer.split(/\r?\n\r?\n/);

        buffer = events.pop() || "";

        events.forEach(processEvent);

        if (streamError) {
          throw streamError;
        }

      }

      buffer += decoder.decode();

      if (buffer.trim()) {
        processEvent(buffer);
      }

      if (streamError) {
        throw streamError;
      }

    } catch (error) {

      try {
        await reader.cancel();
      } catch (cancelError) {}

      if (error.name === "AbortError") {
        throw error;
      }

      throw error;

    }


    if (sources.length) {

      fullText = appendSources(
        fullText,
        sources
      );

      onText(fullText);

    }

    if (!fullText.trim()) {

      return "(No response received. Please try again.)";

    }

    return fullText;

  }


  /* ==========================================================
     13. GOOGLE PROVIDER
     ========================================================== */

  FX.P.google = {

    name: "Google",

    stream: async function (
      config,
      messages,
      system,
      signal,
      onText,
      useSearch
    ) {

      var models = await discoverModels(config.key);

      var searchEnabled = !!useSearch;

      var lastError = null;

      for (
        var index = 0;
        index < models.length;
        index++
      ) {

        var model = models[index];

        try {

          return await streamModel(

            model,
            config,
            messages,
            system,
            signal,
            onText,
            searchEnabled

          );

        } catch (error) {

          if (error.name === "AbortError") {
            throw error;
          }

          /*
            Search fallback:
            If Search is unsupported, retry the same model
            without Search. The AI is explicitly instructed
            not to claim it performed a live search.
          */

          if (
            searchEnabled &&
            isSearchError(error)
          ) {

            searchEnabled = false;

            var fallbackSystem =
              system +
              " IMPORTANT: Live Google Search was unavailable for this request. " +
              "Do not claim to have searched or verified current information. " +
              "Tell the user if live information could not be verified.";

            try {

              return await streamModel(

                model,
                config,
                messages,
                fallbackSystem,
                signal,
                onText,
                false

              );

            } catch (retryError) {

              if (retryError.name === "AbortError") {
                throw retryError;
              }

              error = retryError;

            }

          }

          lastError = error;

          if (
            canRetryModel(error) &&
            index < models.length - 1
          ) {

            console.warn(
              "[FLAX AI] Model unavailable; trying next model:",
              model
            );

            continue;

          }

          if (error.kind === "network") {

            throw {
              userMsg: error.message
            };

          }

          if (error.kind === "stream") {

            throw {
              userMsg: error.message
            };

          }

          if (error.kind === "safety") {

            throw {
              userMsg: error.message
            };

          }

          if (typeof error.status === "number") {

            throw {
              userMsg: explainError(error)
            };

          }

          throw {

            userMsg:
              "Gemini request failed. " +
              (error.message || "Please try again.")

          };

        }

      }

      if (
        lastError &&
        typeof lastError.status === "number"
      ) {

        throw {
          userMsg: explainError(lastError)
        };

      }

      throw {

        userMsg:
          "No available Gemini model could complete this request. " +
          "Check your API key, model access and Google AI Studio settings."

      };

    },


        /* ========================================================
       14. NON-STREAMING GENERATION
       ======================================================== */

    call: async function (
      config,
      prompt,
      system,
      useSearch
    ) {

      var modelList = await discoverModels(config.key);
      var lastError = null;

      for (var i = 0; i < modelList.length; i++) {

        var model = modelList[i];

        var payload = makePayload(
          [
            {
              role: "user",
              content: prompt
            }
          ],
          system,
          !!useSearch
        );

        try {

          var response = await fetch(
            API_BASE +
            encodeURIComponent(model) +
            ":generateContent",
            {
              method: "POST",
              headers: getHeaders(config.key),
              body: JSON.stringify(payload)
            }
          );

          if (!response.ok) {
            throw await readAPIError(response);
          }

          var data = await response.json();

          var candidate =
            data.candidates &&
            data.candidates[0];

          var parts =
            candidate &&
            candidate.content &&
            candidate.content.parts;

          var result = "";

          if (parts) {

            parts.forEach(function (part) {

              if (
                part &&
                typeof part.text === "string" &&
                !part.thought
              ) {
                result += part.text;
              }

            });

          }

          if (!result.trim()) {
            throw {
              status: 500,
              message: "Gemini returned an empty response."
            };
          }

          var sources = extractSources(
            candidate.groundingMetadata
          );

          return appendSources(result, sources);

        } catch (error) {

          lastError = error;

          if (canRetryModel(error)) {
            continue;
          }

          throw {
            userMsg:
              typeof error.status === "number"
                ? explainError(error)
                : error.message || "Gemini request failed."
          };

        }

      }

      throw {
        userMsg: lastError
          ? explainError(lastError)
          : "No available Gemini model could complete this request."
      };

    }

  };


  /* ==========================================================
     15. MAIN AI CALL
     ========================================================== */

  FX.call = async function (
    messages,
    onText,
    signal
  ) {

    var config = FX.cfg();

    if (!config || !config.key) {

      throw {
        userMsg:
          "Gemini API key is missing. Add your API key in FLAX AI settings."
      };

    }

    var system = FX.sysFull();

    var lastMessage =
      messages[messages.length - 1];

    var useSearch =
      lastMessage &&
      lastMessage.role === "user" &&
      NEEDS_SEARCH_RE.test(lastMessage.content || "");

    return await FX.P.google.stream(
      config,
      messages,
      system,
      signal,
      onText,
      useSearch
    );

  };


  /* ==========================================================
     16. API KEY CHECK
     ========================================================== */

  FX.ensureG = async function () {

    try {

      var config = FX.cfg();

      if (!config || !config.key) {
        return false;
      }

      return true;

    } catch (error) {

      console.warn(
        "[FLAX AI] API configuration check failed:",
        error
      );

      return false;

    }

  };


  /* ==========================================================
     17. CHAT TITLE GENERATION
     ========================================================== */

  async function autoTitle(chat) {

    if (!chat || !chat.length) {
      return "New Chat";
    }

    var firstMessage = chat.find(function (message) {
      return message.role === "user";
    });

    if (!firstMessage) {
      return "New Chat";
    }

    var title = String(
      firstMessage.content || "New Chat"
    )
      .replace(/\s+/g, " ")
      .trim();

    if (title.length > 35) {
      title = title.substring(0, 32) + "...";
    }

    if (typeof S === "object" && S) {

      if (!S.title || S.title === "New Chat") {
        S.title = title;
      }

    }

    return title;

  }


  /* ==========================================================
     18. CHAT INTERFACE ELEMENTS
     ========================================================== */

  var messagesBox = $("msgs");
  var inputBox = $("in");
  var sendButton = $("send");
  var micButton = $("mic");
  var form = $("f");

  var chatMessages = [];

  var isGenerating = false;
  var isListening = false;

  var recognition = null;
  var speechEnabled = true;


  /* ==========================================================
     19. MARKDOWN DISPLAY
     ========================================================== */

  function escapeHTML(value) {

    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  }


  function formatText(value) {

    var text = escapeHTML(value);

    text = text.replace(
      /\*\*(.*?)\*\*/g,
      "<strong>$1</strong>"
    );

    text = text.replace(
      /\*(.*?)\*/g,
      "<em>$1</em>"
    );

    text = text.replace(
      /`([^`]+)`/g,
      "<code>$1</code>"
    );

    text = text.replace(
      /\n/g,
      "<br>"
    );

    return text;

  }


  function scrollToBottom() {

    if (messagesBox) {

      messagesBox.scrollTop =
        messagesBox.scrollHeight;

    }

  }


  /* ==========================================================
     20. MESSAGE DISPLAY
     ========================================================== */

  function addMessage(role, content) {

    if (!messagesBox) {
      return null;
    }

    var message = document.createElement("div");

    message.className =
      role === "user"
        ? "message user-message"
        : "message assistant-message";

    message.innerHTML = formatText(content);

    messagesBox.appendChild(message);

    scrollToBottom();

    return message;

  }


  /* ==========================================================
     21. TEXT TO SPEECH
     ========================================================== */

  function cleanSpeechText(text) {

    return String(text || "")

      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")

      .replace(/[*_`#>]/g, "")

      .replace(/https?:\/\/\S+/g, "")

      .replace(/\s+/g, " ")

      .trim();

  }


  function stopSpeech() {

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

  }


  function speakText(text) {

    if (
      !speechEnabled ||
      !("speechSynthesis" in window) ||
      !text
    ) {
      return;
    }

    stopSpeech();

    var utterance =
      new SpeechSynthesisUtterance(
        cleanSpeechText(text)
      );

    utterance.lang =
      /[^\x00-\x7F]/.test(text)
        ? "sw-TZ"
        : "en-US";

    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 1;

    window.speechSynthesis.speak(utterance);

  }


  /* ==========================================================
     22. STOP GENERATION
     ========================================================== */

  function stopGeneration() {

    if (ctl) {

      try {
        ctl.abort();
      } catch (error) {}

      ctl = null;

    }

    isGenerating = false;

    if (sendButton) {
      sendButton.disabled = false;
    }

  }


  /* ==========================================================
     23. INPUT RESIZING
     ========================================================== */

  function resizeInput() {

    if (!inputBox) {
      return;
    }

    inputBox.style.height = "auto";

    inputBox.style.height =
      Math.min(inputBox.scrollHeight, 160) + "px";

  }


  if (inputBox) {

    inputBox.addEventListener(
      "input",
      resizeInput
    );

  }


  /* ==========================================================
     24. SPEECH RECOGNITION
     ========================================================== */

  var SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (SpeechRecognition) {

    recognition = new SpeechRecognition();

    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.lang = "en-US";

    recognition.onstart = function () {

      isListening = true;

      if (micButton) {
        micButton.classList.add("listening");
      }

    };


    recognition.onresult = function (event) {

      var transcript = "";

      for (
        var i = event.resultIndex;
        i < event.results.length;
        i++
      ) {

        transcript +=
          event.results[i][0].transcript;

      }

      if (inputBox && transcript.trim()) {

        inputBox.value = transcript.trim();

        resizeInput();

        if (sendButton) {
          sendButton.disabled = false;
        }

      }

    };


    recognition.onerror = function (event) {

      console.warn(
        "[FLAX AI] Speech recognition error:",
        event.error
      );

    };


    recognition.onend = function () {

      isListening = false;

      if (micButton) {
        micButton.classList.remove("listening");
      }

    };

  }


  /* ==========================================================
     25. MICROPHONE BUTTON
     ========================================================== */

  if (micButton) {

    micButton.addEventListener(
      "click",
      function () {

        if (!recognition) {

          alert(
            "Speech recognition is not supported by this browser."
          );

          return;

        }

        if (isListening) {

          recognition.stop();

          return;

        }

        try {

          recognition.lang = "en-US";

          recognition.start();

        } catch (error) {

          console.warn(
            "[FLAX AI] Microphone could not start:",
            error
          );

        }

      }
    );

  }


  /* ==========================================================
     26. SEND MESSAGE
     ========================================================== */

  async function sendMessage() {

    if (!inputBox || isGenerating) {
      return;
    }

    var userText =
      inputBox.value.trim();

    if (!userText) {
      return;
    }

    if (BLOCKED_RE.test(userText)) {

      inputBox.value = "";

      resizeInput();

      addMessage(
        "assistant",
        "Not found."
      );

      return;

    }

    inputBox.value = "";

    resizeInput();

    chatMessages.push({

      role: "user",

      content: userText

    });

    addMessage(
      "user",
      userText
    );

    var assistantNode =
      addMessage("assistant", "");

    var assistantText = "";

    isGenerating = true;

    if (sendButton) {
      sendButton.disabled = true;
    }

    ctl = new AbortController();

    try {

      var response = await FX.call(

        chatMessages,

        function (text) {

          assistantText = text;

          if (assistantNode) {

            assistantNode.innerHTML =
              formatText(assistantText);

            scrollToBottom();

          }

        },

        ctl.signal

      );

      assistantText = response;

      if (assistantNode) {

        assistantNode.innerHTML =
          formatText(response);

      }

      chatMessages.push({

        role: "model",

        content: response

      });

      await autoTitle(chatMessages);

      speakText(response);

    } catch (error) {

      if (
        error &&
        error.name === "AbortError"
      ) {

        return;

      }

      var errorMessage =
        error.userMsg ||
        error.message ||
        "Something went wrong. Please try again.";

      if (assistantNode) {

        assistantNode.innerHTML =
          formatText(errorMessage);

      }

    } finally {

      isGenerating = false;

      ctl = null;

      if (sendButton) {
        sendButton.disabled = false;
      }

      if (inputBox) {
        inputBox.focus();
      }

    }

  }


  /* ==========================================================
     27. SEND BUTTON AND FORM
     ========================================================== */

  if (sendButton) {

    sendButton.addEventListener(
      "click",
      function (event) {

        event.preventDefault();

        if (isGenerating) {

          stopGeneration();

          return;

        }

        sendMessage();

      }
    );

  }


  if (form) {

    form.addEventListener(
      "submit",
      function (event) {

        event.preventDefault();

        sendMessage();

      }
    );

  }


  if (inputBox) {

    inputBox.addEventListener(
      "keydown",
      function (event) {

        if (
          event.key === "Enter" &&
          !event.shiftKey
        ) {

          event.preventDefault();

          sendMessage();

        }

      }
    );

  }


  /* ==========================================================
     28. INITIALIZATION
     ========================================================== */

  function initializeChat() {

    console.log(
      "[FLAX AI] Chat engine initialized."
    );

    if (inputBox) {
      resizeInput();
    }

    FX.ensureG();

  }


  /* ==========================================================
     29. PUBLIC CONTROLS
     ========================================================== */

  FX.stop = stopGeneration;

  FX.speak = speakText;

  FX.stopSpeech = stopSpeech;

  FX.send = sendMessage;

  FX.chatMessages = chatMessages;


  /* ==========================================================
     30. START FLAX AI
     ========================================================== */

  if (typeof FX.start === "function") {

    FX.start();

  }

  initializeChat();


  console.log(
    "[FLAX AI] v3-chat.js loaded successfully."
  );


})();
