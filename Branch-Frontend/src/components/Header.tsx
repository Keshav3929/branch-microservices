import { useEffect, useState } from "react";
import {
    AppBar, Toolbar, Box, IconButton, Avatar, Tooltip, Badge,
    Popover, Typography, Button, CircularProgress, Pagination,
    Divider, Dialog, DialogTitle, DialogContent, DialogActions, Stack,
    ListItemIcon, List, ListItemButton, ListItemText, Chip
} from "@mui/material";
import {
    NotificationsNone as NotificationsNoneIcon, ArrowBack as ArrowBackIcon,
    Logout as LogoutIcon, SwitchAccount as SwitchAccountIcon, Menu as MenuIcon,
    MenuOpen as MenuOpenIcon, AdminPanelSettings as AdminPanelSettingsIcon,
    PersonOutline as PersonOutlineIcon
} from "@mui/icons-material";
import {
    getNotifications, getUnreadCount,
    markNotificationSeen, markAllNotificationsSeen,
    getSession, signOut
} from "../app/branchApi";
import type { BranchNotification } from "../app/branchApi";

export default function BranchHeader() {
    const session = getSession();
    const isAdmin = session?.role === "ADMIN";
    const initials = session?.username ? session.username.slice(0, 2).toUpperCase() : "?";
    const [notificationAnchor, setNotificationAnchor] = useState<HTMLElement | null>(null);
    const [profileAnchor, setProfileAnchor] = useState<HTMLElement | null>(null);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notifications, setNotifications] = useState<BranchNotification[]>([]);
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [loading, setLoading] = useState(false);
    const [selectedNotification, setSelectedNotification] = useState<BranchNotification | null>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(() => localStorage.getItem("branch_sidebar_open") !== "false");

    useEffect(() => {
        const handleSync = (e: Event) => {
            const custom = e as CustomEvent<{ open: boolean }>;
            setIsSidebarOpen(typeof custom.detail?.open === "boolean" ? custom.detail.open : localStorage.getItem("branch_sidebar_open") !== "false");
        };
        window.addEventListener("branch-sidebar-toggled", handleSync);
        return () => window.removeEventListener("branch-sidebar-toggled", handleSync);
    }, []);

    const handleToggleSidebar = () => window.dispatchEvent(new CustomEvent("toggle-branch-sidebar"));

    useEffect(() => {
        let isCancelled = false;
        const loadUnreadCount = async () => {
            try {
                const count = await getUnreadCount();
                if (!isCancelled) setUnreadCount(count);
            } catch { /* ignore */ }
        };
        void loadUnreadCount();
        const onUpdated = () => void loadUnreadCount();
        window.addEventListener("notifications-updated", onUpdated);
        return () => {
            isCancelled = true;
            window.removeEventListener("notifications-updated", onUpdated);
        };
    }, []);

    useEffect(() => {
        if (!notificationAnchor) return;
        let isCancelled = false;
        const loadNotifications = async () => {
            try {
                const pageResult = await getNotifications(page);
                if (isCancelled) return;
                setNotifications(pageResult.content);
                setTotalPages(pageResult.totalPages);
            } catch (error) {
                if (!isCancelled) {
                    console.error("Failed to load notifications:", error);
                    setNotifications([]);
                }
            } finally {
                if (!isCancelled) setLoading(false);
            }
        };
        void loadNotifications();
        return () => { isCancelled = true; };
    }, [notificationAnchor, page]);

    const handleOpenNotification = async (notification: BranchNotification) => {
        setSelectedNotification(notification);
        if (notification.seen) return;
        try {
            await markNotificationSeen(notification.id);
            setNotifications(items => items.map(item => item.id === notification.id ? { ...item, seen: true } : item));
            setSelectedNotification(current => current?.id === notification.id ? { ...current, seen: true } : current);
            setUnreadCount(count => Math.max(0, count - 1));
        } catch { /* ignore */ }
    };

    const handleMarkAllRead = async () => {
        try {
            await markAllNotificationsSeen();
            setNotifications(items => items.map(item => ({ ...item, seen: true })));
            setUnreadCount(0);
        } catch { /* ignore */ }
    };

    const handleToggleBell = async (button: HTMLElement) => {
        const nextAnchor = notificationAnchor ? null : button;
        setPage(0);
        setNotificationAnchor(nextAnchor);
        if (!nextAnchor) return;
        setLoading(true);
        try {
            setUnreadCount(await getUnreadCount());
        } catch { /* ignore */ }
    };

    return (
        <>
            <AppBar position="fixed" elevation={0} className="app-header">
                <Toolbar className="app-header-toolbar">
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                        <Tooltip title={isSidebarOpen ? "Hide Sidebar" : "Show Sidebar"}>
                            <IconButton
                                size="small"
                                onClick={handleToggleSidebar}
                                aria-label={isSidebarOpen ? "Hide Sidebar" : "Show Sidebar"}
                                sx={{
                                    color: "#17324d", bgcolor: "rgba(23, 50, 77, 0.05)", border: "1px solid #cbd5e1",
                                    borderRadius: 2, p: 0.75, transition: "all 0.2s ease", "&:hover":
                                        { bgcolor: "rgba(23, 50, 77, 0.12)", transform: "scale(1.05)" }
                                }}
                            >
                                {isSidebarOpen
                                    ? <MenuOpenIcon fontSize="small" />
                                    : <MenuIcon fontSize="small" />}
                            </IconButton>
                        </Tooltip>
                        <img src="/dreamsol-logo.jpg" alt="Dreamsol Logo"
                            style={{ height: 46, width: "auto", maxWidth: 220, objectFit: "contain", display: "block" }} />
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                        <Chip size="small" label={isAdmin ? "ADMIN" : "USER"}
                            sx={{
                                fontWeight: 800, fontSize: "0.72rem", height: 26,
                                bgcolor: isAdmin ? "#17324d" : "rgba(100, 116, 139, 0.1)",
                                color: isAdmin ? "#ffffff" : "#475569", borderRadius: 1.5,
                                letterSpacing: 0.5, display: { xs: "none", sm: "inline-flex" }
                            }}
                        />
                        <Tooltip title="Notifications">
                            <IconButton size="small" className="header-icon-btn"
                                onClick={event => handleToggleBell(event.currentTarget)}>
                                <Badge badgeContent={unreadCount} color="error" max={99}>
                                    <NotificationsNoneIcon fontSize="small" />
                                </Badge>
                            </IconButton>
                        </Tooltip>
                        <Tooltip title="Profile & Account">
                            <IconButton size="small" className="header-icon-btn"
                                onClick={event => setProfileAnchor(event.currentTarget)}>
                                <Avatar
                                    sx={{ width: 34, height: 34, bgcolor: "#17324d", fontSize: "0.85rem", fontWeight: 700 }}>
                                    {initials}
                                </Avatar>
                            </IconButton>
                        </Tooltip>
                    </Box>
                </Toolbar>
            </AppBar>

            <Popover
                anchorEl={profileAnchor}
                open={Boolean(profileAnchor)}
                onClose={() => setProfileAnchor(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                transformOrigin={{ vertical: "top", horizontal: "right" }}
                slotProps={{
                    paper: {
                        sx: {
                            mt: 1, width: 290, borderRadius: 3, overflow: "hidden", boxShadow
                                : "0 18px 48px rgba(15,23,42,0.22)"
                        }
                    }
                }}>
                <Box sx={{
                    display: "flex", alignItems: "center", gap: 1.5, px: 2.5, py: 2.5,
                    color: "#fff", background: "linear-gradient(135deg, #0f172a 0%, #24496b 100%)"
                }}>
                    <Avatar
                        sx={{
                            width: 56, height: 56, bgcolor: "#fff", color: "#17324d", fontWeight: 800,
                            fontSize: "1.2rem", boxShadow: "0 0 0 3px rgba(255,255,255,0.25)"
                        }}>
                        {initials}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography fontWeight={700} noWrap>
                            {session?.username}
                        </Typography>
                        <Chip size="small" icon={isAdmin ? <AdminPanelSettingsIcon /> : <PersonOutlineIcon />}
                            label={isAdmin ? "Administrator" : "User"}
                            sx={{
                                mt: 0.5, height: 24, color: "#fff",
                                bgcolor: "rgba(255,255,255,0.18)", "& .MuiChip-icon": { color: "#fff" }
                            }} />
                    </Box>
                </Box>
                <List sx={{ p: 1 }}>
                    <ListItemButton onClick={() => signOut(true)} sx={{ borderRadius: 2, py: 1.25 }}>
                        <ListItemIcon sx={{ minWidth: 40 }}>
                            <SwitchAccountIcon fontSize="small" />
                        </ListItemIcon>
                        <ListItemText primary="Change account" secondary="Sign in as someone else" />
                    </ListItemButton>
                    <ListItemButton onClick={() => signOut()}
                        sx={{ borderRadius: 2, py: 1.25, color: "error.main", "&:hover": { bgcolor: "rgba(211,47,47,0.08)" } }}>
                        <ListItemIcon sx={{ minWidth: 40 }}>
                            <LogoutIcon fontSize="small" color="error" />
                        </ListItemIcon>
                        <ListItemText primary="Logout" />
                    </ListItemButton>
                </List>
            </Popover>

            <Popover open={Boolean(notificationAnchor)} anchorEl={notificationAnchor}
                onClose={() => { if (!selectedNotification) setNotificationAnchor(null); }}
                disableEnforceFocus anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                transformOrigin={{ vertical: "top", horizontal: "right" }}>
                <Box sx={{ width: 380, maxWidth: "95vw" }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, px: 1, py: 1 }}>
                        <Tooltip title="Close notifications">
                            <IconButton size="small" onClick={() => setNotificationAnchor(null)} disabled={Boolean(selectedNotification)}>
                                <ArrowBackIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                        <Box sx={{ flex: 1 }}>
                            <Typography variant="subtitle1" fontWeight={700}>
                                Notifications
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                {unreadCount} unread
                            </Typography>
                        </Box>
                        <Button size="small" onClick={() => void handleMarkAllRead()} disabled={!unreadCount}>
                            Mark all as read
                        </Button>
                    </Box>
                    <Divider />
                    <Box sx={{ minHeight: 120 }}>
                        {loading &&
                            <Box sx={{ display: "flex", justifyContent: "center", p: 3 }}>
                                <CircularProgress size={24} />
                            </Box>}
                        {!loading && !notifications.length &&
                            <Typography variant="body2" color="text.secondary"
                                sx={{ p: 3, textAlign: "center" }}>
                                No notifications yet
                            </Typography>}
                        {notifications.map(notification => (
                            <Box key={notification.id} onClick={() => void handleOpenNotification(notification)}
                                sx={{
                                    px: 2, py: 1.25, cursor: "pointer", bgcolor: notification.seen
                                        ? "transparent" : "#eef4ff", borderBottom: "1px solid #eef0f4", "&:hover":
                                        { bgcolor: notification.seen ? "#fafafa" : "#e3edff" }
                                }}>
                                <Typography variant="body2" sx={{ fontWeight: notification.seen ? 400 : 700 }}>
                                    {notification.message}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    {notification.operation} · {notification.createdAt}
                                </Typography>
                            </Box>
                        ))}
                    </Box>
                    {totalPages > 1 && (
                        <>
                            <Divider />
                            <Box sx={{ display: "flex", justifyContent: "center", py: 1 }}>
                                <Pagination size="small" count={totalPages} page={page + 1} onChange={(_, value) => setPage(value - 1)} />
                            </Box>
                        </>
                    )}
                </Box>
            </Popover>
            <Dialog open={Boolean(selectedNotification)} onClose={() => setSelectedNotification(null)} fullWidth maxWidth="xs" disableEnforceFocus>
                <DialogTitle sx={{ bgcolor: "#17324d", color: "#fff", fontWeight: 700 }}>Notification Details</DialogTitle>
                <DialogContent>
                    {selectedNotification && (
                        <Stack spacing={1.5} sx={{ mt: 2 }}>
                            {([
                                ["Branch Code", selectedNotification.branchCode],
                                ["Branch Name", selectedNotification.branchName],
                                ["Operation", selectedNotification.operation],
                                ["Message", selectedNotification.message],
                                ["Time", selectedNotification.createdAt]
                            ] as const).map(([label, value]) => (
                                <Box key={label}>
                                    <Typography variant="caption" color="text.secondary">{label}</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{value || "N/A"}</Typography>
                                </Box>
                            ))}
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setSelectedNotification(null)}>Close</Button>
                </DialogActions>
            </Dialog>
        </>
    );
}