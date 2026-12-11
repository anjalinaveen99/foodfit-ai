
import React, { useState } from 'react';

import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  router,
  useLocalSearchParams,
} from 'expo-router';

import { api } from '@/services/api';
import { C } from '@/constants/theme';

// =====================================================
// 1. TYPES
// =====================================================

type ChatMessage = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
};

type ChatResponse = {
  reply: string;
};

// =====================================================
// 2. SUGGESTED QUESTIONS
// =====================================================

const SUGGESTED_QUESTIONS = [
  'Why was this product flagged?',
  'Which allergens were detected?',
  'What does my assessment mean?',
  'Can I compare alternative products?',
];

// =====================================================
// 3. CHATBOT SCREEN
// =====================================================

export default function ChatbotScreen() {
  const params = useLocalSearchParams<{
    scanId?: string;
  }>();

  const scanId = Number(params.scanId);

  const validScanId =
    Number.isSafeInteger(scanId) && scanId > 0;

  const [input, setInput] = useState('');

  const [messages, setMessages] = useState<
    ChatMessage[]
  >([
    {
      id: 1,
      role: 'assistant',
      text:
        "Hi! I'm the FoodFit AI Assistant. " +
        'I can help explain your saved food assessment, ' +
        'detected triggers, and product comparisons. ' +
        'What would you like to know?',
    },
  ]);

  const [loading, setLoading] = useState(false);

  // ---------------------------------------------------
  // SEND MESSAGE
  // ---------------------------------------------------

  async function sendMessage(question?: string) {
    const text = (question ?? input).trim();

    if (!text || loading || !validScanId) {
      return;
    }

    if (text.length > 500) {
      return;
    }

    setInput('');
    setLoading(true);

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: 'user',
      text,
    };

    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    try {
      const response = (
        await api.chatbot(text, scanId)
      ) as ChatResponse;

      const assistantMessage: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        text:
          response.reply ||
          'No response was available.',
      };

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ]);
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to contact the assistant.';

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 2,
          role: 'assistant',
          text: message,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  // =====================================================
  // 4. USER INTERFACE
  // =====================================================

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={
        Platform.OS === 'ios'
          ? 'padding'
          : undefined
      }
    >
      <View style={styles.container}>

        {/* HEADER */}

        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
          >
            <Text style={styles.back}>
              ← Back
            </Text>
          </Pressable>

          <Text style={styles.brand}>
            FoodFit{' '}
            <Text style={styles.brandAccent}>
              AI
            </Text>
          </Text>

          <Text style={styles.title}>
            FoodFit AI Assistant
          </Text>

          <Text style={styles.subtitle}>
            Ask questions about your saved food assessment.
          </Text>

          <Text style={styles.disclaimer}>
            Educational rule-based assistant — not medical
            advice or a generative AI model.
          </Text>
        </View>

        {/* CHAT MESSAGES */}

        <ScrollView
          style={styles.chatArea}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
        >
          {!validScanId && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                No valid assessment was selected.
                Please analyze a product first.
              </Text>
            </View>
          )}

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
            <View style={styles.loadingRow}>
              <ActivityIndicator
                color={C.green}
              />

              <Text style={styles.loadingText}>
                Preparing your answer...
              </Text>
            </View>
          )}
        </ScrollView>

        {/* SUGGESTED QUESTIONS */}

        <View style={styles.suggestions}>
          <Text style={styles.suggestionsTitle}>
            Suggested questions
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {SUGGESTED_QUESTIONS.map((question) => (
              <Pressable
                key={question}
                style={styles.suggestionButton}
                disabled={loading || !validScanId}
                onPress={() => sendMessage(question)}
              >
                <Text style={styles.suggestionText}>
                  {question}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* MESSAGE INPUT */}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Ask about your assessment..."
            placeholderTextColor={C.muted}
            value={input}
            onChangeText={setInput}
            maxLength={500}
            multiline
            editable={!loading && validScanId}
          />

          <Pressable
            style={[
              styles.sendButton,
              (loading || !validScanId || !input.trim()) &&
                styles.disabledButton,
            ]}
            onPress={() => sendMessage()}
            disabled={
              loading ||
              !validScanId ||
              !input.trim()
            }
            accessibilityRole="button"
          >
            <Text style={styles.sendText}>
              Send
            </Text>
          </Pressable>
        </View>

      </View>
    </KeyboardAvoidingView>
  );
}

// =====================================================
// 5. STYLES
// =====================================================

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: C.bg,
  },

  container: {
    flex: 1,
    width: '100%',
    maxWidth: 850,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },

  header: {
    backgroundColor: C.card,
    padding: 22,
    borderRadius: 18,
    marginBottom: 12,
  },

  back: {
    color: C.green,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 14,
  },

  brand: {
    color: C.ink,
    fontSize: 22,
    fontWeight: '900',
  },

  brandAccent: {
    color: C.green,
  },

  title: {
    color: C.ink,
    fontSize: 25,
    fontWeight: '900',
    marginTop: 12,
  },

  subtitle: {
    color: C.muted,
    fontSize: 14,
    marginTop: 7,
  },

  disclaimer: {
    color: C.amber,
    fontSize: 12,
    marginTop: 12,
    lineHeight: 18,
  },

  chatArea: {
    flex: 1,
    backgroundColor: C.card,
    borderRadius: 18,
  },

  messages: {
    padding: 18,
    paddingBottom: 30,
  },

  messageRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },

  userRow: {
    justifyContent: 'flex-end',
  },

  assistantRow: {
    justifyContent: 'flex-start',
  },

  bubble: {
    maxWidth: '85%',
    padding: 15,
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
    fontSize: 14,
    lineHeight: 21,
  },

  userText: {
    color: '#FFFFFF',
  },

  assistantText: {
    color: C.ink,
  },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },

  loadingText: {
    color: C.muted,
    fontSize: 13,
  },

  suggestions: {
    paddingVertical: 12,
  },

  suggestionsTitle: {
    color: C.ink,
    fontWeight: '800',
    fontSize: 13,
    marginBottom: 9,
  },

  suggestionButton: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginRight: 8,
  },

  suggestionText: {
    color: C.green,
    fontSize: 12,
    fontWeight: '700',
  },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    backgroundColor: C.card,
    borderRadius: 15,
    padding: 10,
  },

  input: {
    flex: 1,
    minHeight: 45,
    maxHeight: 110,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.ink,
    fontSize: 14,
  },

  sendButton: {
    backgroundColor: C.green,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },

  disabledButton: {
    opacity: 0.5,
  },

  sendText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },

  warningBox: {
    backgroundColor: C.amberSoft,
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
  },

  warningText: {
    color: C.amber,
    fontSize: 13,
    lineHeight: 20,
  },
});
