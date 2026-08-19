import React, { useState, useEffect, useContext, useCallback, useRef } from "react";
import { WebSocketContext } from "src/components/websocket/use-socket";
import { IconButton, Badge, Popover, Box, Typography, List, ListItem, ListItemText, Chip } from "@mui/material";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { useNavigate } from "react-router-dom";

export const NotificationBell = () => {
  const navigate = useNavigate();
  const { sendMessage, addMessageListener, isConnected } = useContext(WebSocketContext);

  const [anchorEl, setAnchorEl] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const subscribedIds = useRef(new Set());

  const subscribeToTask = useCallback(
    (taskId) => {
      if (!taskId || subscribedIds.current.has(taskId)) return;
      subscribedIds.current.add(taskId);
      sendMessage({ type: "subscribe", uuid: taskId });
    },
    [sendMessage],
  );

  useEffect(() => {
    if (!isConnected) return;

    fetch("/model-hub/async-tasks/?limit=20")
      .then((res) => res.json())
      .then((data) => {
        const tasks = data.tasks || [];
        const withReadState = tasks.map((task) => ({ ...task, read: false }));
        setNotifications(withReadState);
        setUnreadCount(withReadState.length);
        tasks.forEach((task) => subscribeToTask(task.id));
      })
      .catch((err) => console.error("Failed to fetch notifications:", err));
  }, [isConnected, subscribeToTask]);

  useEffect(() => {
    const removeListener = addMessageListener((message) => {
      if (message?.type !== "eval_status_update") return;

      setNotifications((prev) => {
        const existingIndex = prev.findIndex((n) => n.id === message.eval_id);
        const updated = {
          id: message.eval_id,
          type: "evaluation",
          title: `Evaluation ${message.status}`,
          status: message.status,
          error_message: message.error_message,
          read: false,
          created_at: new Date().toISOString(),
        };

        if (existingIndex === -1) {
          return [updated, ...prev];
        }
        const next = [...prev];
        next[existingIndex] = { ...next[existingIndex], ...updated };
        return next;
      });

      setUnreadCount((prev) => prev + 1);
    });

    return removeListener;
  }, [addMessageListener]);

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  const handleClose = () => setAnchorEl(null);

  const handleNotificationClick = (notification) => {
    handleClose();
    if (notification.status === "completed") {
      navigate(`/evaluations/${notification.id}`);
    } else if (notification.status === "failed") {
      navigate(`/evaluations/${notification.id}?retry=true`);
    }
  };

  const open = Boolean(anchorEl);

  const getStatusColor = (status) => {
    const colors = {
      queued: "default",
      running: "warning",
      processing: "warning",
      completed: "success",
      failed: "error",
      pending: "default",
    };
    return colors[status] || "default";
  };

  return (
    <>
      <IconButton onClick={handleClick} color="inherit">
        <Badge badgeContent={unreadCount} color="error">
          <NotificationsIcon />
        </Badge>
      </IconButton>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        PaperProps={{ sx: { width: 400, maxHeight: 500 } }}
      >
        <Box sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Notifications
          </Typography>
          {notifications.length === 0 ? (
            <Typography color="text.secondary" align="center" sx={{ py: 3 }}>
              No notifications yet
            </Typography>
          ) : (
            <List sx={{ maxHeight: 400, overflow: "auto" }}>
              {notifications.map((notif) => (
                <ListItem
                  key={notif.id}
                  button
                  onClick={() => handleNotificationClick(notif)}
                  sx={{
                    borderRadius: 1,
                    mb: 0.5,
                    bgcolor: notif.read ? "transparent" : "action.hover",
                  }}
                >
                  <ListItemText
                    primary={notif.title}
                    secondary={new Date(notif.created_at).toLocaleTimeString()}
                  />
                  <Chip label={notif.status} size="small" color={getStatusColor(notif.status)} />
                </ListItem>
              ))}
            </List>
          )}
        </Box>
      </Popover>
    </>
  );
};