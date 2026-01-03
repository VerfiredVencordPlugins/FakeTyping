/*
 * Vencord, a Discord client mod
 * Copyright (c) 2024 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";
import { ChannelStore, Menu, RestAPI, Toasts, UserStore } from "@webpack/common";

// Aktif typing kanalları
const typingChannels = new Map<string, NodeJS.Timeout>();

function getChannelName(channelId: string): string {
    const channel = ChannelStore.getChannel(channelId);
    if (!channel) return "Bilinmeyen";

    if (channel.type === 1) {
        const recipient = channel.recipients?.[0];
        if (recipient) {
            const user = UserStore.getUser(recipient);
            return user?.username || "DM";
        }
        return "DM";
    }

    return channel.name || "Kanal";
}

async function sendTyping(channelId: string) {
    try {
        await RestAPI.post({ url: `/channels/${channelId}/typing` });
    } catch (e) {
        console.error("[FakeTyping] Hata:", e);
    }
}

function startTyping(channelId: string) {
    if (typingChannels.has(channelId)) {
        Toasts.show({
            message: "Bu kanalda zaten yazıyor gösteriliyor!",
            type: Toasts.Type.FAILURE,
            id: Toasts.genId()
        });
        return;
    }

    const channelName = getChannelName(channelId);

    // İlk typing'i gönder
    sendTyping(channelId);

    // Her 9 saniyede tekrarla (10 saniyede kayboluyor)
    const interval = setInterval(() => {
        sendTyping(channelId);
    }, 9000);

    typingChannels.set(channelId, interval);

    Toasts.show({
        message: `${channelName} kanalında yazıyor gösteriliyor...`,
        type: Toasts.Type.SUCCESS,
        id: Toasts.genId()
    });
}

function stopTyping(channelId: string) {
    const interval = typingChannels.get(channelId);
    if (interval) {
        clearInterval(interval);
        typingChannels.delete(channelId);

        const channelName = getChannelName(channelId);
        Toasts.show({
            message: `${channelName} kanalında yazıyor durduruldu.`,
            type: Toasts.Type.SUCCESS,
            id: Toasts.genId()
        });
    }
}

function stopAllTyping() {
    typingChannels.forEach((interval, channelId) => {
        clearInterval(interval);
    });
    typingChannels.clear();

    Toasts.show({
        message: "Tüm yazıyor gösterimleri durduruldu.",
        type: Toasts.Type.SUCCESS,
        id: Toasts.genId()
    });
}

const ChannelContext: NavContextMenuPatchCallback = (children, { channel }: any) => {
    if (!channel) return;

    const isTyping = typingChannels.has(channel.id);

    children.push(
        <Menu.MenuGroup>
            <Menu.MenuItem
                id="fake-typing-toggle"
                label={isTyping ? "Yazmayı Durdur" : "Yazıyor Göster"}
                color={isTyping ? "danger" : "default"}
                action={() => isTyping ? stopTyping(channel.id) : startTyping(channel.id)}
            />
            {typingChannels.size > 0 && (
                <Menu.MenuItem
                    id="fake-typing-stop-all"
                    label={`Tümünü Durdur (${typingChannels.size} aktif)`}
                    color="danger"
                    action={() => stopAllTyping()}
                />
            )}
        </Menu.MenuGroup>
    );
};

export default definePlugin({
    name: "FakeTyping",
    description: "İstediğin kanalda sürekli 'yazıyor...' göster",
    authors: [{ name: "verfired", id: 1362177941882142923n }],

    contextMenus: {
        "channel-context": ChannelContext,
        "user-context": ChannelContext,
        "gdm-context": ChannelContext
    },

    stop() {
        // Plugin kapatıldığında tüm typing'leri durdur
        stopAllTyping();
    }
});
