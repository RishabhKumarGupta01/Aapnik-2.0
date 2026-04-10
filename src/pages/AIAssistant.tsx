import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send, Bot, User, Sparkles, TrendingUp, Package, Users, Wallet,
  RefreshCw, Loader2, Brain, Lightbulb, Target, BarChart3, DollarSign,
  MessageSquare, Plus, Trash2, History, ChevronLeft, Copy, Check
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useSubscription } from '@/hooks/useSubscription';
import UpgradePrompt from '@/components/subscription/UpgradePrompt';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
}

interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

interface AISection {
  key: string;
  title: string;
  icon: React.ElementType;
  prompt: string;
  description: string;
  badgeColor: string;
}

const AI_SECTIONS: AISection[] = [
  {
    key: 'analysis',
    title: 'AI Analysis',
    icon: Brain,
    prompt: 'Perform a comprehensive business analysis. Cover: 1) Revenue trends & growth rate 2) Expense patterns & efficiency 3) Product performance ranking 4) Customer acquisition & retention metrics 5) Inventory health score. Use tables and bullet points. Be specific with numbers.',
    description: 'Deep-dive into your business performance metrics',
    badgeColor: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  },
  {
    key: 'insights',
    title: 'AI Insights',
    icon: Lightbulb,
    prompt: 'Provide proactive business insights based on my data. Identify: 1) Hidden patterns in sales data 2) Customer behavior anomalies 3) Product correlations (frequently bought together) 4) Seasonal trends 5) Underperforming areas that need attention. Flag any urgent issues with ⚠️ emoji.',
    description: 'Proactive patterns and opportunities discovered in your data',
    badgeColor: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  },
  {
    key: 'suggestions',
    title: 'AI Suggestions',
    icon: Target,
    prompt: 'Give me actionable business suggestions and recommendations. Cover: 1) Top 5 actions I should take this week 2) Pricing optimization opportunities 3) Inventory reorder recommendations 4) Customer engagement strategies 5) Cost reduction opportunities. Prioritize by impact (High/Medium/Low).',
    description: 'Actionable recommendations to grow your business',
    badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  },
  {
    key: 'predictions',
    title: 'Next Month Predictions',
    icon: BarChart3,
    prompt: 'Based on my historical data, predict the following for next month: 1) Expected revenue range (optimistic/realistic/pessimistic) 2) Top 5 products likely to sell most 3) Expected expense breakdown 4) Predicted profit margin 5) Inventory items that will need restocking 6) Customer payment collections expected. Present predictions with confidence levels.',
    description: 'Data-driven forecasts for the upcoming month',
    badgeColor: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
  },
  {
    key: 'cashflow',
    title: 'Cash Flow Insights',
    icon: DollarSign,
    prompt: 'Analyze my cash flow in detail: 1) Current cash position summary 2) Cash inflow vs outflow trend (daily/weekly) 3) Outstanding receivables aging analysis 4) Upcoming payment obligations 5) Cash flow health score (1-10) 6) Risk of cash crunch in next 30 days 7) Recommendations to improve cash flow. Use ✅ for healthy metrics and ⚠️ for concerning ones.',
    description: 'Comprehensive cash flow health and risk assessment',
    badgeColor: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  },
];

const quickActions = [
  { icon: TrendingUp, label: 'Business Health', prompt: 'Give me a complete business health report. Analyze my cash flow, profitability, and identify any concerns.' },
  { icon: Package, label: 'Inventory Analysis', prompt: 'Analyze my inventory. Which products are selling well? Which are slow-moving? What should I reorder?' },
  { icon: Users, label: 'Customer Insights', prompt: 'Analyze my customer data. Who are my top customers? Are there any with outstanding payments I should follow up with?' },
  { icon: Wallet, label: 'Expense Review', prompt: 'Review my expenses. Where am I spending the most? Are there any cost-cutting opportunities?' },
];

const AIAssistant: React.FC = () => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const { t } = useLanguage();
  const { currentShopId, user } = useAuth();
  const { canAccess, isLoading: subLoading } = useSubscription(currentShopId);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sectionData, setSectionData] = useState<Record<string, string>>({});
  const [sectionLoading, setSectionLoading] = useState<Record<string, boolean>>({});

  // Conversation state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load conversations list
  const loadConversations = useCallback(async () => {
    if (!currentShopId || !user) return;
    setConversationsLoading(true);
    try {
      const { data, error } = await supabase
        .from('chat_conversations')
        .select('*')
        .eq('shop_id', currentShopId)
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      setConversations((data as Conversation[]) || []);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    } finally {
      setConversationsLoading(false);
    }
  }, [currentShopId, user]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Load messages for a conversation
  const loadConversationMessages = useCallback(async (conversationId: string) => {
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      setMessages((data || []).map((m: any) => ({ id: m.id, role: m.role as 'user' | 'assistant', content: m.content })));
      setActiveConversationId(conversationId);
      setHistoryOpen(false);
    } catch (err) {
      console.error('Failed to load messages:', err);
      toast.error('Failed to load chat history');
    }
  }, []);

  // Create new conversation
  const createConversation = async (firstMessage: string): Promise<string | null> => {
    if (!currentShopId || !user) return null;
    const title = firstMessage.length > 50 ? firstMessage.slice(0, 50) + '...' : firstMessage;
    try {
      const { data, error } = await supabase
        .from('chat_conversations')
        .insert({ shop_id: currentShopId, user_id: user.id, title })
        .select('id')
        .single();
      if (error) throw error;
      const newId = (data as any).id;
      loadConversations();
      return newId;
    } catch (err) {
      console.error('Failed to create conversation:', err);
      return null;
    }
  };

  // Save message to DB
  const saveMessage = async (conversationId: string, role: string, content: string) => {
    try {
      await supabase.from('chat_messages').insert({ conversation_id: conversationId, role, content });
    } catch (err) {
      console.error('Failed to save message:', err);
    }
  };

  // Delete conversation
  const deleteConversation = async (id: string) => {
    try {
      const { error } = await supabase.from('chat_conversations').delete().eq('id', id);
      if (error) throw error;
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
      loadConversations();
      toast.success('Chat deleted');
    } catch (err) {
      console.error('Failed to delete conversation:', err);
      toast.error('Failed to delete chat');
    }
  };

  // New chat
  const startNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setHistoryOpen(false);
  };

  // Streaming helper
  const streamFromAPI = async (
    userMessages: Message[],
    onDelta: (fullContent: string) => void,
  ): Promise<string> => {
    const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/business-ai`;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error('Not authenticated');

    const resp = await fetch(CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({
        messages: userMessages.map(m => ({ role: m.role, content: m.content })),
        shopId: currentShopId,
      }),
    });

    if (!resp.ok) {
      const errorData = await resp.json().catch(() => ({}));
      throw new Error(errorData.error || `Request failed with status ${resp.status}`);
    }
    if (!resp.body) throw new Error('No response body');

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let textBuffer = '';
    let fullContent = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      textBuffer += decoder.decode(value, { stream: true });

      let newlineIndex: number;
      while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
        let line = textBuffer.slice(0, newlineIndex);
        textBuffer = textBuffer.slice(newlineIndex + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (line.startsWith(':') || line.trim() === '') continue;
        if (!line.startsWith('data: ')) continue;
        const jsonStr = line.slice(6).trim();
        if (jsonStr === '[DONE]') break;
        try {
          const parsed = JSON.parse(jsonStr);
          const content = parsed.choices?.[0]?.delta?.content as string | undefined;
          if (content) {
            fullContent += content;
            onDelta(fullContent);
          }
        } catch {
          textBuffer = line + '\n' + textBuffer;
          break;
        }
      }
    }
    return fullContent;
  };

  // Section loading
  const loadSection = useCallback(async (section: AISection) => {
    if (!currentShopId || sectionLoading[section.key]) return;
    setSectionLoading(prev => ({ ...prev, [section.key]: true }));
    setSectionData(prev => ({ ...prev, [section.key]: '' }));
    try {
      await streamFromAPI(
        [{ role: 'user', content: section.prompt }],
        (content) => setSectionData(prev => ({ ...prev, [section.key]: content })),
      );
    } catch (error) {
      setSectionData(prev => ({
        ...prev,
        [section.key]: `⚠️ Error: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again.`,
      }));
    } finally {
      setSectionLoading(prev => ({ ...prev, [section.key]: false }));
    }
  }, [currentShopId, sectionLoading]);

  // Chat send
  const handleSend = async (prompt?: string) => {
    const messageText = prompt || input.trim();
    if (!messageText || isLoading || !currentShopId || !user) return;

    const userMessage: Message = { role: 'user', content: messageText };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    let convId = activeConversationId;

    try {
      // Create conversation if new
      if (!convId) {
        convId = await createConversation(messageText);
        if (!convId) throw new Error('Failed to create conversation');
        setActiveConversationId(convId);
      }

      // Save user message
      await saveMessage(convId, 'user', messageText);

      // Update conversation title & timestamp
      if (messages.length === 0) {
        await supabase.from('chat_conversations').update({ title: messageText.slice(0, 80), updated_at: new Date().toISOString() }).eq('id', convId);
      } else {
        await supabase.from('chat_conversations').update({ updated_at: new Date().toISOString() }).eq('id', convId);
      }

      // Stream AI response
      const finalContent = await streamFromAPI(newMessages, (content) => {
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last?.role === 'assistant') {
            return prev.map((m, i) => i === prev.length - 1 ? { ...m, content } : m);
          }
          return [...prev, { role: 'assistant', content }];
        });
      });

      // Save assistant message
      if (convId && finalContent) {
        await saveMessage(convId, 'assistant', finalContent);
      }

      loadConversations();
    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: `Sorry, I encountered an error: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again.` },
      ]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const renderSectionCard = (section: AISection) => {
    const data = sectionData[section.key];
    const loading = sectionLoading[section.key];
    const Icon = section.icon;

    return (
      <Card key={section.key} className="overflow-hidden">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                <Icon className="w-5 h-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">{section.title}</CardTitle>
                <CardDescription className="text-xs">{section.description}</CardDescription>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => loadSection(section)} disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span className="ml-1.5 hidden sm:inline">{data ? 'Refresh' : 'Generate'}</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading && !data ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/6" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/6" />
            </div>
          ) : data ? (
            <ScrollArea className="max-h-[500px]">
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown>{data}</ReactMarkdown>
              </div>
            </ScrollArea>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                <Icon className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground mb-3">Click "Generate" to get {section.title.toLowerCase()}</p>
              <Button size="sm" onClick={() => loadSection(section)}>
                <Sparkles className="w-4 h-4 mr-1.5" />
                Generate {section.title}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  if (!subLoading && !canAccess('aiAssistant')) {
    return (
      <div className="p-6">
        <UpgradePrompt feature="AI Business Assistant" requiredPlan="pro" description="Get AI-powered business insights, price optimization, and smart recommendations to grow your business." />
      </div>
    );
  }

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 7rem)' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold">AapnikAI</h1>
            <p className="text-sm text-muted-foreground">Your intelligent business assistant</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
        <TabsList className="w-full justify-start overflow-x-auto mb-3 h-auto flex-wrap gap-1 flex-shrink-0">
          <TabsTrigger value="dashboard" className="gap-1.5">
            <Brain className="w-4 h-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </TabsTrigger>
          {AI_SECTIONS.map(s => (
            <TabsTrigger key={s.key} value={s.key} className="gap-1.5">
              <s.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{s.title.replace('AI ', '')}</span>
            </TabsTrigger>
          ))}
          <TabsTrigger value="chat" className="gap-1.5">
            <MessageSquare className="w-4 h-4" />
            <span className="hidden sm:inline">Chat</span>
          </TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard" className="flex-1 overflow-auto mt-0">
          <div className="grid grid-cols-1 gap-4 pb-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Generate AI-powered insights for your business</p>
              <Button
                variant="default"
                size="sm"
                onClick={() => AI_SECTIONS.forEach(s => { if (!sectionData[s.key] && !sectionLoading[s.key]) loadSection(s); })}
                disabled={AI_SECTIONS.some(s => sectionLoading[s.key])}
              >
                <Sparkles className="w-4 h-4 mr-1.5" />
                Generate All
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {AI_SECTIONS.map(section => {
                const data = sectionData[section.key];
                const loading = sectionLoading[section.key];
                const Icon = section.icon;
                return (
                  <Card key={section.key} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab(section.key)}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-2">
                        <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', section.badgeColor)}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <CardTitle className="text-sm font-semibold">{section.title}</CardTitle>
                        {data && <Badge variant="secondary" className="ml-auto text-[10px]">Ready</Badge>}
                        {loading && <Loader2 className="w-3 h-3 animate-spin ml-auto text-muted-foreground" />}
                      </div>
                    </CardHeader>
                    <CardContent>
                      {data ? (
                        <p className="text-xs text-muted-foreground line-clamp-3">{data.replace(/[#*_`>-]/g, '').slice(0, 150)}...</p>
                      ) : (
                        <p className="text-xs text-muted-foreground">{section.description}</p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </TabsContent>

        {/* Individual section tabs */}
        {AI_SECTIONS.map(section => (
          <TabsContent key={section.key} value={section.key} className="flex-1 overflow-auto mt-0">
            {renderSectionCard(section)}
          </TabsContent>
        ))}

        {/* Chat Tab */}
        <TabsContent value="chat" className="flex-1 overflow-hidden mt-0">
          <div className="h-full bg-card rounded-xl border border-border/50 flex flex-col">
            {/* Chat header with history */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50 bg-muted/30 flex-shrink-0">
              <div className="flex items-center gap-2">
                <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="sm" className="gap-1.5">
                      <History className="w-4 h-4" />
                      <span className="hidden sm:inline">History</span>
                      {conversations.length > 0 && (
                        <Badge variant="secondary" className="text-[10px] ml-1">{conversations.length}</Badge>
                      )}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-80">
                    <SheetHeader>
                      <SheetTitle className="flex items-center gap-2">
                        <History className="w-5 h-5" />
                        Chat History
                      </SheetTitle>
                    </SheetHeader>
                    <div className="mt-4">
                      <Button variant="outline" size="sm" className="w-full mb-4 gap-1.5" onClick={startNewChat}>
                        <Plus className="w-4 h-4" />
                        New Chat
                      </Button>
                      <ScrollArea className="h-[calc(100vh-12rem)]">
                        {conversationsLoading ? (
                          <div className="space-y-2">
                            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
                          </div>
                        ) : conversations.length === 0 ? (
                          <div className="text-center py-8">
                            <MessageSquare className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                            <p className="text-sm text-muted-foreground">No chat history yet</p>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {conversations.map(conv => (
                              <div
                                key={conv.id}
                                className={cn(
                                  'group flex items-center gap-2 p-3 rounded-lg cursor-pointer transition-colors',
                                  activeConversationId === conv.id ? 'bg-primary/10 border border-primary/20' : 'hover:bg-muted'
                                )}
                                onClick={() => loadConversationMessages(conv.id)}
                              >
                                <MessageSquare className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">{conv.title}</p>
                                  <p className="text-[11px] text-muted-foreground">{formatDate(conv.updated_at)}</p>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                                  onClick={(e) => { e.stopPropagation(); deleteConversation(conv.id); }}
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-destructive" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                      </ScrollArea>
                    </div>
                  </SheetContent>
                </Sheet>
                {activeConversationId && (
                  <span className="text-sm text-muted-foreground truncate max-w-[200px]">
                    {conversations.find(c => c.id === activeConversationId)?.title || 'Chat'}
                  </span>
                )}
              </div>
              <Button variant="ghost" size="sm" className="gap-1.5" onClick={startNewChat}>
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">New Chat</span>
              </Button>
            </div>

            {/* Messages area - this is the scrollable middle section */}
            <div className="flex-1 overflow-y-auto min-h-0">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full p-6">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mb-4">
                    <Bot className="w-8 h-8 text-primary" />
                  </div>
                  <h2 className="text-lg font-semibold mb-2">How can I help you today?</h2>
                  <p className="text-muted-foreground text-center max-w-md mb-6">
                    Ask anything about your business data, trends, or strategies. Your conversations are saved automatically.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
                    {quickActions.map((action) => (
                      <button
                        key={action.label}
                        onClick={() => handleSend(action.prompt)}
                        className="flex items-center gap-3 p-4 rounded-xl border border-border/50 bg-background hover:bg-secondary/50 transition-colors text-left"
                      >
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <action.icon className="w-5 h-5 text-primary" />
                        </div>
                        <span className="font-medium text-sm">{action.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-4 space-y-4">
                  {messages.map((message, index) => (
                    <div key={index} className={cn('group flex gap-2', message.role === 'user' ? 'justify-end' : 'justify-start')}>
                      {message.role === 'assistant' && (
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center flex-shrink-0 mt-1">
                          <Bot className="w-4 h-4 text-primary-foreground" />
                        </div>
                      )}
                      <div className="flex flex-col gap-1 max-w-[80%]">
                        <div className={cn(
                          'rounded-2xl px-4 py-3',
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground rounded-br-md'
                            : 'bg-secondary/50 border border-border/50 rounded-bl-md'
                        )}>
                          {message.role === 'assistant' ? (
                            <div className="prose prose-sm dark:prose-invert max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                              <ReactMarkdown>{message.content}</ReactMarkdown>
                            </div>
                          ) : (
                            <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                          )}
                        </div>
                        {/* Action buttons - appear on hover */}
                        <div className={cn(
                          'flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity',
                          message.role === 'user' ? 'justify-end' : 'justify-start'
                        )}>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(message.content);
                              setCopiedIndex(index);
                              setTimeout(() => setCopiedIndex(null), 2000);
                              toast.success('Copied to clipboard');
                            }}
                            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                          >
                            {copiedIndex === index ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            {copiedIndex === index ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            onClick={() => {
                              setMessages(prev => prev.filter((_, i) => i !== index));
                              toast.success('Message removed');
                            }}
                            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      </div>
                      {message.role === 'user' && (
                        <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0 mt-1">
                          <User className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                  ))}
                  {isLoading && messages[messages.length - 1]?.role === 'user' && (
                    <div className="flex gap-3 justify-start">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center flex-shrink-0">
                        <Bot className="w-4 h-4 text-primary-foreground" />
                      </div>
                      <div className="bg-secondary/50 border border-border/50 rounded-2xl rounded-bl-md px-4 py-3 flex items-center gap-2">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input - always pinned at bottom */}
            <div className="p-3 border-t border-border/50 bg-background/80 backdrop-blur-sm flex-shrink-0">
              <div className="flex gap-2 items-end">
                <Textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about your business... (Shift+Enter for new line)"
                  disabled={isLoading || !currentShopId}
                  className="flex-1 rounded-2xl px-4 py-2.5 min-h-[42px] max-h-[160px] resize-none"
                  rows={1}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = 'auto';
                    target.style.height = Math.min(target.scrollHeight, 160) + 'px';
                  }}
                />
                <Button
                  onClick={() => handleSend()}
                  disabled={!input.trim() || isLoading || !currentShopId}
                  size="icon"
                  className="rounded-full flex-shrink-0 h-[42px] w-[42px]"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1.5 text-center">
                Conversations saved automatically • Powered by BAapnikAI
              </p>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AIAssistant;
