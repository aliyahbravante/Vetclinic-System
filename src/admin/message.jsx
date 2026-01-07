import React, { useState, useEffect, useRef } from "react";
import "./Message.css";
import { FiSend, FiMoreVertical, FiEdit2, FiTrash2, FiAlertCircle, FiX, FiArrowLeft } from "react-icons/fi";

// API Configuration - HOSTED VERSION
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';

const API_ENDPOINTS = {
  chat: `${API_BASE_URL}/message_api.php`,
  profileImage: `${API_BASE_URL}/get_profile_image.php`
};

// Mock data for offline/development use
const MOCK_CONVERSATIONS = [
  {
    id: 1,
    name: "John Doe",
    last_message: "Thank you for the consultation!",
    last_message_time: new Date().toISOString(),
    last_sender: "owner",
    unread_count: 2,
    profileImageUri: null
  },
  {
    id: 2,
    name: "Jane Smith",
    last_message: "When is the next vaccination due?",
    last_message_time: new Date(Date.now() - 3600000).toISOString(),
    last_sender: "owner",
    unread_count: 1,
    profileImageUri: null
  },
  {
    id: 3,
    name: "Robert Johnson",
    last_message: "You: The test results look good.",
    last_message_time: new Date(Date.now() - 7200000).toISOString(),
    last_sender: "admin",
    unread_count: 0,
    profileImageUri: null
  },
  {
    id: 4,
    name: "Maria Garcia",
    last_message: "Is my pet's appointment confirmed?",
    last_message_time: new Date(Date.now() - 86400000).toISOString(),
    last_sender: "owner",
    unread_count: 0,
    profileImageUri: null
  }
];

const MOCK_MESSAGES = {
  1: [
    {
      message_id: 1,
      message: "Hello, I have a question about my pet's health.",
      created_at: new Date(Date.now() - 86400000).toISOString(),
      is_admin: "no",
      is_edited: "no"
    },
    {
      message_id: 2,
      message: "Hello! I'd be happy to help. What's your concern?",
      created_at: new Date(Date.now() - 86000000).toISOString(),
      is_admin: "yes",
      is_edited: "no"
    },
    {
      message_id: 3,
      message: "My dog Max has been acting lethargic lately.",
      created_at: new Date(Date.now() - 85000000).toISOString(),
      is_admin: "no",
      is_edited: "no"
    },
    {
      message_id: 4,
      message: "I recommend bringing Max in for a check-up. When would be convenient for you?",
      created_at: new Date(Date.now() - 84000000).toISOString(),
      is_admin: "yes",
      is_edited: "no"
    },
    {
      message_id: 5,
      message: "Thank you for the consultation!",
      created_at: new Date().toISOString(),
      is_admin: "no",
      is_edited: "no"
    }
  ],
  2: [
    {
      message_id: 6,
      message: "When is the next vaccination due?",
      created_at: new Date(Date.now() - 3600000).toISOString(),
      is_admin: "no",
      is_edited: "no"
    }
  ],
  3: [
    {
      message_id: 7,
      message: "The test results look good.",
      created_at: new Date(Date.now() - 7200000).toISOString(),
      is_admin: "yes",
      is_edited: "no"
    }
  ],
  4: [
    {
      message_id: 8,
      message: "Is my pet's appointment confirmed?",
      created_at: new Date(Date.now() - 86400000).toISOString(),
      is_admin: "no",
      is_edited: "no"
    }
  ]
};

function Message() {
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inboxConversations, setInboxConversations] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [editingMessage, setEditingMessage] = useState(null);
  const [editText, setEditText] = useState("");
  const [showMenu, setShowMenu] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pollingInterval, setPollingInterval] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdateTime, setLastUpdateTime] = useState(null);
  const [lastMessageId, setLastMessageId] = useState(null);
  const [hasNewActivity, setHasNewActivity] = useState(false);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const [showChatOnMobile, setShowChatOnMobile] = useState(false);
  
  const menuRef = useRef(null);
  const messagesEndRef = useRef(null);

  const apiCall = async (url, options = {}) => {
    try {
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        },
        ...options
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const responseText = await response.text();
      
      if (!responseText.trim()) {
        throw new Error('Empty response from server');
      }

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        throw new Error(`Server returned invalid JSON`);
      }
      
      return data;
      
    } catch (error) {
      console.error('API call failed:', error);
      throw error;
    }
  };

  const testAPIConnection = async () => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.chat}?test=1`);
      setIsConnected(true);
      return response.success;
    } catch (error) {
      setIsConnected(false);
      throw error;
    }
  };

  // FIXED: Updated to properly fetch and format profile images
  const getProfileImage = async (ownerId) => {
    try {
      console.log('Fetching profile image for owner:', ownerId);
      
      const response = await fetch(`${API_ENDPOINTS.profileImage}?owner_id=${ownerId}`);
      const result = await response.json();
      
      console.log('Profile image API response:', result);
      
      if (result.success && result.has_profile_image && result.profile_image) {
        // The API returns base64 string, we need to create proper data URL
        const imageType = result.profile_image_type || 'jpeg';
        const dataUrl = `data:image/${imageType};base64,${result.profile_image}`;
        
        console.log('Profile image URL created for owner:', ownerId);
        return dataUrl;
      }
      
      console.log('No profile image available for owner:', ownerId);
      return null;
    } catch (error) {
      console.error('Error fetching profile image for owner', ownerId, ':', error);
      return null;
    }
  };

  const updateConversationLastMessage = (ownerId, message, timestamp, senderType) => {
    setInboxConversations(prev => 
      prev.map(conv => {
        if (conv.id === ownerId) {
          return {
            ...conv,
            last_message: message,
            last_message_time: timestamp,
            last_sender: senderType,
            unread_count: (activeChat?.id === ownerId && senderType === 'admin') 
              ? conv.unread_count 
              : (senderType === 'owner' ? conv.unread_count + 1 : conv.unread_count)
          };
        }
        return conv;
      })
    );
  };

  const fetchConversations = async (silentUpdate = false) => {
    try {
      if (!silentUpdate) {
        setLoading(true);
        setError(null);
      }
      
      await testAPIConnection();
      
      const url = lastUpdateTime 
        ? `${API_ENDPOINTS.chat}?conversations=1&last_update=${encodeURIComponent(lastUpdateTime)}`
        : `${API_ENDPOINTS.chat}?conversations=1`;
        
      const response = await apiCall(url);
      
      if (response && response.success) {
        // Only update UI if there are updates or it's the first load (no lastUpdateTime)
        // For subsequent updates, only refresh if server indicates has_updates
        const hasUpdates = !lastUpdateTime || response.has_updates === true;
        
        if (hasUpdates) {
          const sortedConversations = response.conversations.sort((a, b) => {
            const timeA = new Date(a.last_message_time || 0);
            const timeB = new Date(b.last_message_time || 0);
            return timeB - timeA;
          });
          
          // Fetch profile images for all conversations
          console.log('Fetching profile images for', sortedConversations.length, 'conversations');
          
          const conversationsWithImages = await Promise.all(
            sortedConversations.map(async (conv) => {
              const profileImageUri = await getProfileImage(conv.id);
              return {
                ...conv,
                profileImageUri
              };
            })
          );
          
          console.log('Conversations with images:', conversationsWithImages.filter(c => c.profileImageUri).length, 'have images');
          
          const totalUnread = conversationsWithImages.reduce((sum, conv) => {
            return sum + (conv.unread_count || 0);
          }, 0);
          
          setInboxConversations(conversationsWithImages);
          setUnreadMessageCount(totalUnread);
          
          if (activeChat && conversationsWithImages.length > 0) {
            const updatedActiveChat = conversationsWithImages.find(conv => conv.id === activeChat.id);
            if (updatedActiveChat) {
              setActiveChat(updatedActiveChat);
            }
          }
          
          if (response.has_updates && silentUpdate) {
            setHasNewActivity(true);
            setTimeout(() => setHasNewActivity(false), 3000);
          }
          
          // Update server_time timestamp after processing updates
          if (response.server_time) {
            setLastUpdateTime(response.server_time);
          }
          
          return response.has_updates || !lastUpdateTime;
        } else {
          // Even if no updates, update the timestamp to track when we last checked
          if (response.server_time) {
            setLastUpdateTime(response.server_time);
          }
          return false;
        }
      }
      return false;
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock conversations for development:', error.message);
      if (!silentUpdate) {
        const totalUnread = MOCK_CONVERSATIONS.reduce((sum, conv) => {
          return sum + (conv.unread_count || 0);
        }, 0);
        setInboxConversations(MOCK_CONVERSATIONS);
        setUnreadMessageCount(totalUnread);
        setError(null); // Clear error so UI shows data
      }
      return false;
    } finally {
      if (!silentUpdate) {
        setLoading(false);
      }
    }
  };

  const fetchMessages = async (ownerId, silentUpdate = false) => {
    try {
      if (!silentUpdate) {
        setLoading(true);
        setError(null);
      }
      
      const url = silentUpdate && lastMessageId 
        ? `${API_ENDPOINTS.chat}?messages=1&owner_id=${ownerId}&last_message_id=${lastMessageId}`
        : `${API_ENDPOINTS.chat}?messages=1&owner_id=${ownerId}`;
        
      const response = await apiCall(url);
      
      if (response && response.success) {
        const transformedMessages = response.messages.map(msg => ({
          message_id: msg.message_id || msg.id,
          message: msg.message || msg.text,
          created_at: msg.created_at || msg.timestamp,
          is_admin: msg.is_admin || (msg.sender === 'bot' ? 'yes' : 'no'),
          is_edited: msg.is_edited
        }));
        
        if (silentUpdate && lastMessageId && transformedMessages.length > 0) {
          const newMessages = transformedMessages.filter(msg => 
            msg.message_id > lastMessageId
          );
          
          // Only update if there are actually new messages
          if (newMessages.length > 0) {
            setMessages(prevMessages => [...prevMessages, ...newMessages]);
            
            const newestMessage = newMessages[newMessages.length - 1];
            setLastMessageId(newestMessage.message_id);
            
            updateConversationLastMessage(
              ownerId,
              newestMessage.message,
              newestMessage.created_at,
              newestMessage.is_admin === 'yes' ? 'admin' : 'owner'
            );
            
            setHasNewActivity(true);
            setTimeout(() => setHasNewActivity(false), 2000);
            
            setTimeout(() => {
              messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
            }, 100);
            
            await markMessagesAsRead(ownerId);
            return true; // Return true to indicate new data was detected
          }
          return false; // No new messages
        } else {
          setMessages(transformedMessages);
          
          if (transformedMessages.length > 0) {
            const lastMessage = transformedMessages[transformedMessages.length - 1];
            setLastMessageId(lastMessage.message_id);
          }
          
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
          }, 100);
          
          await markMessagesAsRead(ownerId);
          return true;
        }
      } else {
        if (!silentUpdate) {
          setMessages([]);
          setLastMessageId(null);
        }
        return false;
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock messages for development:', error.message);
      if (!silentUpdate) {
        const mockMessages = MOCK_MESSAGES[ownerId] || [];
        setMessages(mockMessages);
        if (mockMessages.length > 0) {
          const lastMessage = mockMessages[mockMessages.length - 1];
          setLastMessageId(lastMessage.message_id);
        }
        setError(null); // Clear error so UI shows data
      }
      return false;
    } finally {
      if (!silentUpdate) {
        setLoading(false);
      }
    }
  };

  const markMessagesAsRead = async (ownerId) => {
    try {
      await apiCall(API_ENDPOINTS.chat, {
        method: 'PUT',
        body: JSON.stringify({
          mark_read: true,
          owner_id: ownerId,
          user_type: 'admin'
        })
      });

      setInboxConversations(prev => 
        prev.map(conv => 
          conv.id === ownerId 
            ? { ...conv, unread_count: 0 }
            : conv
        )
      );
    } catch (error) {
      console.error('Error marking messages as read:', error);
    }
  };

  const sendMessageToBackend = async (ownerId, messageText) => {
    try {
      const response = await apiCall(API_ENDPOINTS.chat, {
        method: 'POST',
        body: JSON.stringify({
          owner_id: ownerId,
          message: messageText,
          sender_type: 'admin'
        })
      });

      if (response && response.success) {
        return response.data;
      } else {
        throw new Error(response?.message || 'Failed to send message');
      }
    } catch (error) {
      throw error;
    }
  };

  const editMessageInBackend = async (messageId, newText) => {
    try {
      const response = await apiCall(API_ENDPOINTS.chat, {
        method: 'PUT',
        body: JSON.stringify({
          message_id: messageId,
          message: newText
        })
      });

      if (response && response.success) {
        return response;
      } else {
        throw new Error(response?.message || 'Failed to edit message');
      }
    } catch (error) {
      throw error;
    }
  };

  const deleteMessageFromBackend = async (messageId) => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.chat}?message_id=${messageId}`, {
        method: 'DELETE'
      });

      if (response && response.success) {
        return response;
      } else {
        throw new Error(response?.message || 'Failed to delete message');
      }
    } catch (error) {
      throw error;
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (newMessage.trim() === "" || !activeChat || loading) return;

    const messageText = newMessage.trim();
    setNewMessage("");

    try {
      setLoading(true);
      setError(null);
      
      const sentMessage = await sendMessageToBackend(activeChat.id, messageText);
      
      const newMessageObj = {
        message_id: sentMessage.message_id,
        message: sentMessage.message,
        created_at: sentMessage.created_at,
        is_admin: 'yes',
        is_edited: 'no'
      };
      
      setMessages(prevMessages => [...prevMessages, newMessageObj]);
      setLastMessageId(sentMessage.message_id);
      
      updateConversationLastMessage(
        activeChat.id,
        sentMessage.message,
        sentMessage.created_at,
        'admin'
      );
      
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);

    } catch (error) {
      console.error('Error sending message:', error);
      setError(error.message);
      setNewMessage(messageText);
    } finally {
      setLoading(false);
    }
  };

  const handleEditMessage = async (messageId, newText) => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await editMessageInBackend(messageId, newText);

      if (response.success) {
        setMessages(prevMessages => 
          prevMessages.map(msg => 
            msg.message_id === messageId 
              ? { ...msg, message: newText, is_edited: 'yes' }
              : msg
          )
        );
        
        const editedMessage = messages.find(msg => msg.message_id === messageId);
        if (editedMessage && messageId === lastMessageId) {
          updateConversationLastMessage(
            activeChat.id,
            newText,
            editedMessage.created_at,
            'admin'
          );
        }
        
        setEditingMessage(null);
        setEditText("");
      } else {
        throw new Error(response.message || 'Failed to edit message');
      }
      
    } catch (error) {
      console.error('Error editing message:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('Are you sure you want to delete this message?')) {
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const response = await deleteMessageFromBackend(messageId);

      if (response.success) {
        setMessages(prevMessages => 
          prevMessages.filter(msg => msg.message_id !== messageId)
        );
      } else {
        throw new Error(response.message || 'Failed to delete message');
      }

    } catch (error) {
      console.error('Error deleting message:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleConversationSelect = async (conversation) => {
    setActiveChat(conversation);
    setMessages([]);
    setLastMessageId(null);
    setEditingMessage(null);
    setEditText("");
    setShowMenu(null);
    
    // On mobile, show chat section when conversation is selected
    if (window.innerWidth <= 768) {
      setShowChatOnMobile(true);
    }
    
    await fetchMessages(conversation.id, false);
  };

  const handleBackToInbox = () => {
    setShowChatOnMobile(false);
    setActiveChat(null);
    setMessages([]);
    setLastMessageId(null);
  };

  const startPolling = () => {
    const interval = setInterval(async () => {
      try {
        if (!isConnected) {
          await testAPIConnection();
        }
        
        // Check conversations for updates - only refresh if there are updates
        const hasConversationUpdates = await fetchConversations(true);
        
        // Only fetch messages if there's an active chat
        // And only refresh messages when new data is detected
        if (activeChat && activeChat.id) {
          // Always check for new messages, but only update if new ones are found
          const hasNewMessages = await fetchMessages(activeChat.id, true);
          
          // If new messages were detected, the fetchMessages function already updated the UI
          // No need for additional refresh
        } else if (hasConversationUpdates) {
          // If conversations updated but no active chat, that's fine - inbox will auto-refresh
        }
      } catch (error) {
        console.error('Polling error:', error);
        setIsConnected(false);
      }
    }, 2000);

    setPollingInterval(interval);
  };

  const stopPolling = () => {
    if (pollingInterval) {
      clearInterval(pollingInterval);
      setPollingInterval(null);
    }
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const loadData = async () => {
      await fetchConversations();
      startPolling();
    };
    loadData();
    
    return () => {
      stopPolling();
    };
  }, []);

  useEffect(() => {
    if (messagesEndRef.current && !editingMessage) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Handle window resize - reset mobile view state when switching to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768) {
        setShowChatOnMobile(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const formatTime = (dateTimeStr) => {
    if (!dateTimeStr) return '';
    
    try {
      const date = new Date(dateTimeStr);
      return date.toLocaleString('en-PH', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return dateTimeStr;
    }
  };

  const isWithinEditTime = (createdAt) => {
    if (!createdAt) return false;
    
    try {
      const messageTime = new Date(createdAt);
      const currentTime = new Date();
      const diffInMinutes = Math.abs(currentTime - messageTime) / (1000 * 60);
      
      return diffInMinutes <= 10;
    } catch (error) {
      return false;
    }
  };

  return (
    <div className="message-container">
      <div className="message-title">
        MESSAGE
        {error && (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px',
            fontSize: '14px',
            color: '#ff4444',
            padding: '8px 12px',
            backgroundColor: '#ffe6e6',
            borderRadius: '6px'
          }}>
            <FiAlertCircle />
            <span>{error}</span>
            <button 
              onClick={() => setError(null)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <FiX />
            </button>
          </div>
        )}
      </div>
      
      <div className="message-content">
        <div className={`message-chat-section ${showChatOnMobile ? 'show-on-mobile' : 'hide-on-mobile'}`}>
          <div className="message-chat-header">
            {activeChat ? (
              <>
                <button 
                  className="message-back-btn"
                  onClick={handleBackToInbox}
                  aria-label="Back to inbox"
                >
                  <FiArrowLeft />
                </button>
                {activeChat.name}
                {hasNewActivity && (
                  <span style={{
                    marginLeft: '10px',
                    padding: '2px 8px',
                    backgroundColor: '#4CAF50',
                    color: 'white',
                    borderRadius: '10px',
                    fontSize: '10px',
                    fontWeight: 'bold'
                  }}>
                    LIVE
                  </span>
                )}
              </>
            ) : (
              'Select a conversation'
            )}
            {loading && <span style={{marginLeft: '10px', fontSize: '12px', opacity: 0.8}}>Loading...</span>}
          </div>
          
          <div className="message-chat-messages">
            {loading && messages.length === 0 && (
              <div className="message-loading">
                Loading messages...
              </div>
            )}
            
            {messages.length === 0 && !loading && activeChat && (
              <div className="message-empty">
                No messages yet. Start the conversation!
              </div>
            )}
            
            {!activeChat && (
              <div className="message-empty">
                <p>Select a conversation from the inbox to start messaging.</p>
              </div>
            )}
            
            {messages.map((message) => (
              <div 
                key={message.message_id} 
                className={`message-bubble ${message.is_admin === 'yes' ? 'message-user' : 'message-other'}`}
              >
                {message.is_edited === 'yes' && (
                  <div className={`message-edited-label ${message.is_admin === 'yes' ? 'message-edited-admin' : 'message-edited-owner'}`}>
                    Edited
                  </div>
                )}
                {editingMessage === message.message_id ? (
                  <div className="message-edit-form">
                    <input
                      type="text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="message-edit-input"
                      disabled={loading}
                    />
                    <div className="message-edit-actions">
                      <button 
                        onClick={() => handleEditMessage(message.message_id, editText)}
                        disabled={loading}
                      >
                        {loading ? 'Saving...' : 'Save'}
                      </button>
                      <button 
                        onClick={() => {
                          setEditingMessage(null);
                          setEditText("");
                        }}
                        disabled={loading}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {message.message}
                    <div className="message-time">
                      {formatTime(message.created_at)}
                    </div>
                    {message.is_admin === 'yes' && (
                      <div className="message-actions" ref={menuRef}>
                        <button 
                          className="message-more-btn"
                          onClick={() => setShowMenu(showMenu === message.message_id ? null : message.message_id)}
                          disabled={loading}
                        >
                          <FiMoreVertical />
                        </button>
                        <div className={`message-menu ${showMenu === message.message_id ? 'show' : ''}`}>
                          {isWithinEditTime(message.created_at) && (
                            <button 
                              onClick={() => {
                                setEditingMessage(message.message_id);
                                setEditText(message.message);
                                setShowMenu(null);
                              }}
                              disabled={loading}
                            >
                              <FiEdit2 /> Edit
                            </button>
                          )}
                          <button 
                            onClick={() => {
                              setShowMenu(null);
                              handleDeleteMessage(message.message_id);
                            }}
                            disabled={loading}
                          >
                            <FiTrash2 /> Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
            
            <div ref={messagesEndRef} />
          </div>
          
          <div className="message-chat-input">
            <form onSubmit={handleSendMessage}>
              <input
                type="text"
                placeholder="Write your message"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                disabled={!activeChat || loading}
              />
              <button type="submit" disabled={!activeChat || loading}>
                <FiSend className="message-send-icon" />
              </button>
            </form>
          </div>
        </div>
        
        <div className={`message-inbox-section ${showChatOnMobile ? 'hide-on-mobile' : 'show-on-mobile'}`}>
          <div className="message-inbox-header">
            Inbox ({inboxConversations.length})
            {unreadMessageCount > 0 && (
              <span style={{
                marginLeft: '8px',
                background: '#ff0000',
                color: 'white',
                padding: '2px 8px',
                borderRadius: '10px',
                fontSize: '11px',
                fontWeight: 'bold'
              }}>
                {unreadMessageCount}
              </span>
            )}
          </div>
          
          <div className="message-inbox-list">
            {inboxConversations.length === 0 && !loading && (
              <div className="message-inbox-empty">
                <p>No conversations yet</p>
              </div>
            )}
            
            {loading && inboxConversations.length === 0 && (
              <div className="message-inbox-empty">
                Loading conversations...
              </div>
            )}
            
            {inboxConversations.map((conversation) => (
              <div 
                key={conversation.id} 
                className={`message-inbox-item ${conversation.id === activeChat?.id ? 'message-inbox-active' : ''} ${conversation.unread_count > 0 ? 'message-inbox-unread-highlight' : ''}`}
                onClick={() => handleConversationSelect(conversation)}
              >
                <div className="message-inbox-avatar">
                  {conversation.profileImageUri ? (
                    <img 
                      src={conversation.profileImageUri} 
                      alt={conversation.name}
                      className="message-avatar-image"
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '2px solid #e5e7eb'
                      }}
                      onError={(e) => {
                        console.error('Image failed to load for conversation:', conversation.id);
                        e.target.style.display = 'none';
                        e.target.parentNode.innerHTML = `<div class="message-avatar-placeholder">${conversation.name.charAt(0).toUpperCase()}</div>`;
                      }}
                    />
                  ) : (
                    <div className="message-avatar-placeholder">
                      {conversation.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="message-inbox-details">
                  <div className="message-inbox-name">
                    {conversation.name}
                  </div>
                  <div className="message-inbox-preview">
                    {conversation.last_sender === 'admin' 
                      ? `You: ${conversation.last_message || 'No message'}`
                      : (conversation.last_message || 'No message')}
                  </div>
                </div>
                <div className="message-inbox-meta">
                  <div className="message-inbox-time">
                    {formatTime(conversation.last_message_time)}
                  </div>
                  {conversation.unread_count > 0 && (
                    <div className="message-inbox-unread">
                      {conversation.unread_count}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Message;