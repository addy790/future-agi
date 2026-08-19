import React, { createContext, useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useSocket } from "src/hooks/use-socket";

const NotificationContext = createContext();

export const NotificationProvider = ({ children }) => {
  const { addMessageListener } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetch("/model-hub/async-tasks/?limit=20")
      .then(res => res.json())
      .then(data => {
        if (data.tasks) {
          const withRead = data.tasks.map(t => ({ ...t, read: false }));
          setNotifications(withRead);
          setUnreadCount(withRead.length);
        }
      })
      .catch(() => {
        // Silent fail
      });
  }, []);

  useEffect(() => {
    const remove = addMessageListener((message) => {
      try {
        const data = JSON.parse(message.data);
        if (data.type === "eval_status_update") {
          const newNotif = {
            id: data.eval_id,
            title: `Evaluation ${data.status}`,
            status: data.status,
            read: false,
            created_at: new Date().toISOString()
          };
          setNotifications(prev => [newNotif, ...prev]);
          setUnreadCount(prev => prev + 1);
        }
      } catch (e) {
        // Silent fail
      }
    });
    return remove;
  }, [addMessageListener]);

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, markAllAsRead }}>
      {children}
    </NotificationContext.Provider>
  );
};

NotificationProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useNotifications = () => useContext(NotificationContext);