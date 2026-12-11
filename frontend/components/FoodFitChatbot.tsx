
import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';

import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { C } from '@/constants/theme';

// =====================================================
// 1. TYPES
// =====================================================

type ChatMessage = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
};

type HistoryItem = {
  id: number;
  barcode: string;
  product_name?: string;
};

type ChatResponse = {
  reply: string;
};

// =====================================================
// 2. SUGGESTED QUESTIONS
// =====================================================

const SUGGESTED_QUESTIONS = [
  'Why doesn’t it match?',
  'What allergens were found?',
  'Explain my result',
  'What can I choose instead?',
];

const WELCOME_MESSAGE: ChatMessage = {
  id: 1,
  role: 'assistant',
  text:
    "Hi! I'm your FoodFit Buddy. " +
    'I can help you understand your last food scan. ' +
    'What would you like to know?',
};

// =====================================================
// 3. FLOATING CHATBOT
// =====================================================

export default function FoodFitChatbot() {
  const pathname = usePathname();
  const { token, ready } = useAuth();

  const { width, height } = useWindowDimensions();

  const scrollRef = useRef<ScrollView>(null);
  const nextId = useRef(2);
  const sessionRef = useRef(0);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const [scanId, setScanId] = useState<number | null>(
    null
  );

  const [scanLoading, setScanLoading] = useState(false);

  const [messages, setMessages] = useState<
    ChatMessage[]
  >([WELCOME_MESSAGE]);

  const hidden =
    !ready ||
    !token ||
    pathname === '/login' ||
    pathname === '/register';

  // ---------------------------------------------------
  // RESPONSIVE WINDOW DIMENSIONS
  // ---------------------------------------------------

  const chatWidth = Math.min(
    390,
    Math.max(1, width - 24)
  );

  const chatHeight = Math.min(
    540,
    Math.max(240, height - 135)
  );

  // ---------------------------------------------------
  // RESET CHAT WHEN USER LOGS OUT
  // ---------------------------------------------------

  useEffect(() => {
    if (!token) {
      sessionRef.current += 1;
      setOpen(false);
      setInput('');
      setScanId(null);
      setMessages([WELCOME_MESSAGE]);
      setLoading(false);
    }
  }, [token]);

  // ---------------------------------------------------
  // LOAD LATEST SAVED ASSESSMENT
  // ---------------------------------------------------

  useEffect(() => {
    if (hidden || !open) {
      return;
    }

    let active = true;

    setScanLoading(true);

    async function loadLatestScan() {
      try {
        const history =
          (await api.history()) as HistoryItem[];

        if (!active) return;

        const latest = Array.isArray(history)
          ? history[0]
          : undefined;

        const id = Number(latest?.id);

        setScanId(
          Number.isSafeInteger(id) && id > 0
            ? id
            : null
        );
      } catch {
        if (active) {
          setScanId(null);
        }
      } finally {
        if (active) {
          setScanLoading(false);
        }
      }
    }

    void loadLatestScan();

    return () => {
      active = false;
    };
  }, [hidden, open, pathname]);

  // ---------------------------------------------------
  // AUTO-SCROLL TO LATEST MESSAGE
  // ---------------------------------------------------

  function scrollToBottom() {
    scrollRef.current?.scrollToEnd({
      animated: true,
    });
  }

  useEffect(() => {
    if (open) {
      scrollToBottom();
    }
  }, [messages, loading, open]);

  // ---------------------------------------------------
  // ADD MESSAGE
  // ---------------------------------------------------

  function addMessage(
    role: 'user' | 'assistant',
    text: string
  ) {
    const id = nextId.current++;

    setMessages((previous) => [
      ...previous,
      { id, role, text },
    ]);
  }

  // ---------------------------------------------------
  // SEND CHAT MESSAGE
  // ---------------------------------------------------

  async function sendMessage(question?: string) {
    const text = (question ?? input).trim();

    if (
      !text ||
      text.length > 500 ||
      loading ||
      scanLoading
    ) {
      return;
    }

    setInput('');

    addMessage('user', text);

    if (!scanId) {
      addMessage(
        'assistant',
        'Please scan and check a food first. ' +
        'Then I can explain your result.'
      );
      return;
    }

    const currentSession = sessionRef.current;

    setLoading(true);

    try {
      const response = (
        await api.chatbot(text, scanId)
      ) as ChatResponse;

      if (sessionRef.current !== currentSession) {
        return;
      }

      addMessage(
        'assistant',
        response.reply ||
          'No response was available.'
      );
    } catch (error: unknown) {
      if (sessionRef.current !== currentSession) {
        return;
      }

      addMessage(
        'assistant',
        error instanceof Error
          ? error.message
          : 'Unable to contact FoodFit Buddy.'
      );
    } finally {
      if (sessionRef.current === currentSession) {
        setLoading(false);
      }
    }
  }

  // ---------------------------------------------------
  // CLOSE CHAT
  // ---------------------------------------------------

  function toggleChat() {
    setOpen((previous) => !previous);
  }

  if (hidden) {
    return null;
  }

  // =====================================================
  // 4. CHATBOT INTERFACE
  // =====================================================

  return (
    <View
      style={styles.overlay}
      pointerEvents="box-none"
    >
      {open && (
        <KeyboardAvoidingView
          behavior={
            Platform.OS === 'ios'
              ? 'padding'
              : undefined
          }
          style={[
            styles.chatWindow,
            {
              width: chatWidth,
              height: chatHeight,
            },
          ]}
        >
          {/* HEADER */}

          <View style={styles.header}>
            <View style={styles.headerIdentity}>
              <View style={styles.botAvatar}>
                <Ionicons name="chatbubble-ellipses-outline" size={24} color={C.green} />
              </View>

              <View style={styles.headerText}>
                <Text style={styles.headerTitle}>
                  FoodFit Buddy
                </Text>

                <Text style={styles.headerSubtitle}>
                  Your friendly food helper
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => setOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Minimize assistant"
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>
                ×
              </Text>
            </Pressable>
          </View>

          {/* CURRENT ASSESSMENT STATUS */}

          <View style={styles.statusBar}>
            <View style={styles.statusDot} />

            <Text style={styles.statusText}>
              {scanLoading
                ? 'Loading your last scan...'
                : scanId
                  ? 'Using your last saved scan'
                  : 'Scan a food to get started'}
            </Text>
          </View>

          {/* CHAT MESSAGES */}

          <ScrollView
            ref={scrollRef}
            style={styles.chatArea}
            contentContainerStyle={styles.messageList}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={scrollToBottom}
          >
            {messages.map((message) => (
              <View
                key={message.id}
                style={[
                  styles.messageRow,
                  message.role === 'user'
                    ? styles.userRow
                    : styles.assistantRow,
                ]}
              >
                {message.role === 'assistant' && (
                  <View style={styles.smallAvatar}>
                    <Ionicons name="chatbubble-ellipses-outline" size={16} color={C.green} />
                  </View>
                )}

                <View
                  style={[
                    styles.bubble,
                    message.role === 'user'
                      ? styles.userBubble
                      : styles.assistantBubble,
                  ]}
                >
                  <Text
                    style={[
                      styles.messageText,
                      message.role === 'user'
                        ? styles.userText
                        : styles.assistantText,
                    ]}
                  >
                    {message.text}
                  </Text>
                </View>
              </View>
            ))}

            {loading && (
              <View style={styles.typingRow}>
                <ActivityIndicator
                  size="small"
                  color={C.green}
                />

                <Text style={styles.typingText}>
                  Thinking...
                </Text>
              </View>
            )}
          </ScrollView>

          {/* SUGGESTED QUESTIONS */}

          <View style={styles.suggestionsSection}>
            <Text style={styles.suggestionsTitle}>
              Suggested questions
            </Text>

            <View style={styles.suggestionsGrid}>
              {SUGGESTED_QUESTIONS.map(
                (question) => (
                  <Pressable
                    key={question}
                    style={styles.suggestionButton}
                    disabled={loading || scanLoading}
                    onPress={() =>
                      void sendMessage(question)
                    }
                    accessibilityRole="button"
                  >
                    <Text style={styles.suggestionText}>
                      {question}
                    </Text>
                  </Pressable>
                )
              )}
            </View>
          </View>

          {/* MESSAGE INPUT */}

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Ask FoodFit Buddy..."
              placeholderTextColor={C.muted}
              value={input}
              onChangeText={setInput}
              maxLength={500}
              multiline
              editable={!loading && !scanLoading}
              accessibilityLabel="Chat message"
            />

            <Pressable
              style={[
                styles.sendButton,
                (
                  loading ||
                  scanLoading ||
                  !input.trim()
                ) && styles.disabledButton,
              ]}
              disabled={
                loading ||
                scanLoading ||
                !input.trim()
              }
              onPress={() => void sendMessage()}
              accessibilityRole="button"
            >
              <Text style={styles.sendText}>
                Send
              </Text>
            </Pressable>
          </View>

          {/* EDUCATIONAL DISCLAIMER */}

          <Text style={styles.disclaimer}>
            Rule-based educational assistant.
            Not medical advice.
          </Text>
        </KeyboardAvoidingView>
      )}

      {/* FLOATING BUTTON */}

      <Pressable
        style={styles.floatingButton}
        onPress={toggleChat}
        accessibilityRole="button"
        accessibilityLabel={
          open
            ? 'Close FoodFit Buddy'
            : 'Open FoodFit Buddy'
        }
      >
        <Ionicons name={open ? "close-outline" : "chatbubble-ellipses-outline"} size={24} color={C.white} />
        {!open && <Text style={styles.floatingLabel}>Ask Buddy</Text>}
      </Pressable>
    </View>
  );
}

// =====================================================
// 5. STYLES
// =====================================================

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
  },

  floatingButton: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    minWidth: 60,
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 8,
    height: 60,
    borderRadius: 30,
    backgroundColor: C.green,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: {
      width: 0,
      height: 4,
    },
  },

  floatingLabel: {
    color: C.white,
    fontSize: 14,
    fontWeight: '700',
  },

  floatingIcon: {
    color: '#FFFFFF',
    fontSize: 29,
    fontWeight: '700',
  },

  chatWindow: {
    position: 'absolute',
    bottom: 96,
    right: 12,
    backgroundColor: C.card,
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: {
      width: 0,
      height: 6,
    },
  },

  header: {
    backgroundColor: C.green,
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  headerIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  botAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  botAvatarText: {
    color: C.green,
    fontSize: 24,
    fontWeight: '800',
  },

  headerText: {
    marginLeft: 10,
    flex: 1,
  },

  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },

  headerSubtitle: {
    color: '#E8F5EE',
    fontSize: 11,
    marginTop: 3,
  },

  closeButton: {
    padding: 5,
  },

  closeText: {
    color: '#FFFFFF',
    fontSize: 27,
  },

  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: C.bg,
  },

  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.green,
    marginRight: 8,
  },

  statusText: {
    color: C.muted,
    fontSize: 11,
    flex: 1,
  },

  chatArea: {
    flex: 1,
  },

  messageList: {
    padding: 14,
    paddingBottom: 20,
  },

  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 14,
  },

  userRow: {
    justifyContent: 'flex-end',
  },

  assistantRow: {
    justifyContent: 'flex-start',
  },

  smallAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E5F4EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },

  smallAvatarText: {
    color: C.green,
    fontSize: 16,
  },

  bubble: {
    maxWidth: '83%',
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 15,
  },

  userBubble: {
    backgroundColor: C.green,
    borderBottomRightRadius: 4,
  },

  assistantBubble: {
    backgroundColor: C.bg,
    borderBottomLeftRadius: 4,
  },

  messageText: {
    fontSize: 15,
    lineHeight: 22,
  },

  userText: {
    color: '#FFFFFF',
  },

  assistantText: {
    color: C.ink,
  },

  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 8,
  },

  typingText: {
    color: C.muted,
    fontSize: 12,
  },

  suggestionsSection: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },

  suggestionsTitle: {
    color: C.ink,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 8,
  },

  suggestionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },

  suggestionButton: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: C.card,
    maxWidth: '100%',
  },

  suggestionText: {
    color: C.green,
    fontSize: 11,
    fontWeight: '600',
  },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },

  input: {
    flex: 1,
    minHeight: 43,
    maxHeight: 90,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: C.ink,
  },

  sendButton: {
    backgroundColor: C.green,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 10,
  },

  disabledButton: {
    opacity: 0.5,
  },

  sendText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  disclaimer: {
    color: C.muted,
    textAlign: 'center',
    fontSize: 10,
    paddingBottom: 10,
  },
});
