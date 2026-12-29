<template>
  <view class="page">
    <!-- 会话列表 -->
    <block v-if="!active">
      <view class="card head">
        <view class="row-between">
          <view>
            <view class="section-title">家校沟通</view>
          </view>
          <button v-if="canCreate" class="mini-btn" @click="openCreate">＋ 新建群聊</button>
        </view>
      </view>

      <view v-if="loading" class="empty">加载中…</view>
      <view v-else-if="!chats.length" class="empty">暂无会话</view>

      <view class="card item" v-for="c in chats" :key="c.id" @click="openChat(c)">
        <view class="row-between">
          <view class="c-name">{{ c.name }}</view>
          <view v-if="c.unread" class="dot">{{ c.unread }}</view>
        </view>
        <view class="muted meta">{{ c.bind || "群聊" }}<text v-if="c.kind"> · {{ c.kind }}</text></view>
        <view class="last">{{ c.last || "暂无消息" }}</view>
      </view>
    </block>

    <!-- 聊天窗口 -->
    <block v-else>
      <view class="chat-page">
        <view class="chat-head">
          <text class="back" @click="active = null">‹ 返回</text>
          <view class="chat-title-box">
            <view class="chat-title">{{ active.name }}</view>
            <view class="muted">{{ active.bind }}</view>
          </view>
          <button v-if="canCreate && active.kind === '群聊'" class="mini-btn" @click="openInvite">＋ 邀请</button>
        </view>

        <scroll-view scroll-y class="msgs" :scroll-top="scrollTop">
          <view v-if="!active.msgs.length" class="empty">还没有消息</view>
          <view v-for="(m, i) in active.msgs" :key="i" class="msg" :class="{ mine: isMine(m) }">
            <view v-if="!isMine(m)" class="from">{{ m.from }}</view>
            <view class="bubble">{{ m.text }}</view>
            <view class="time">{{ m.time }}</view>
          </view>
        </scroll-view>

        <view class="input-bar">
          <input v-model="text" class="chat-input" placeholder="输入消息…" placeholder-class="ph" confirm-type="send" @confirm="send" />
          <button class="send-btn" @click="send">发送</button>
        </view>
      </view>
    </block>

    <!-- 新建群聊 -->
    <view v-if="showCreate" class="mask" @click="showCreate = false">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>新建群聊</text>
          <text class="close" @click="showCreate = false">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="field">
            <text class="label">群聊名称</text>
            <input v-model="newName" class="input" placeholder="请输入群聊名称" placeholder-class="ph" />
          </view>
          <view class="field">
            <text class="label">选择成员（已选 {{ selected.length }} 人）</text>
            <scroll-view scroll-y class="member-list">
              <view
                v-for="u in users"
                :key="u.account"
                class="member"
                :class="{ active: selected.includes(u.name) }"
                @click="toggleMember(u.name)"
              >
                <view class="member-name">{{ u.name }}</view>
                <view class="muted">{{ u.role }} · {{ u.dept || "—" }}</view>
                <view v-if="selected.includes(u.name)" class="tick">✓</view>
              </view>
            </scroll-view>
          </view>
          <button class="btn-primary" :loading="creating" @click="createChat">创建群聊</button>
        </scroll-view>
      </view>
    </view>

    <!-- 邀请成员 -->
    <view v-if="showInvite" class="mask" @click="showInvite = false">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>邀请成员</text>
          <text class="close" @click="showInvite = false">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="field">
            <text class="label">选择要加入群聊的成员（已选 {{ inviteSelected.length }} 人）</text>
            <scroll-view scroll-y class="member-list">
              <view
                v-for="u in inviteUsers"
                :key="u.account"
                class="member"
                :class="{ active: inviteSelected.includes(u.name) }"
                @click="toggleInvite(u.name)"
              >
                <view class="member-name">{{ u.name }}</view>
                <view class="muted">{{ u.role }} · {{ u.dept || "—" }}</view>
                <view v-if="inviteSelected.includes(u.name)" class="tick">✓</view>
              </view>
              <view v-if="!inviteUsers.length" class="muted">暂无可邀请的成员</view>
            </scroll-view>
          </view>
          <button class="btn-primary" :loading="inviting" @click="addMembers">加入群聊</button>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script>
import { request, getUser } from "../../common/request";

export default {
  data() {
    return {
      user: {},
      chats: [],
      loading: true,
      active: null,
      text: "",
      scrollTop: 0,
      users: [],
      showCreate: false,
      newName: "",
      selected: [],
      creating: false,
      showInvite: false,
      inviteUsers: [],
      inviteSelected: [],
      inviting: false
    };
  },
  computed: {
    canCreate() {
      return ["教师", "教秘", "企业导师", "企业教秘", "管理员"].includes(this.user.role);
    }
  },
  onShow() {
    this.user = getUser() || {};
    this.load();
  },
  methods: {
    async load() {
      this.loading = true;
      try {
        const all = await request("GET", "/api/chats");
        // 企业端不展示家校端单聊（家长等），只看企业群聊
        this.chats = this.user.portal === "enterprise" ? all.filter((c) => c.kind === "群聊") : all;
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.loading = false;
      }
    },
    openChat(c) {
      c.unread = 0;
      this.active = c;
      this.toBottom();
    },
    isMine(m) {
      return m.from === this.user.name;
    },
    toBottom() {
      this.$nextTick(() => {
        this.scrollTop = 999999;
        setTimeout(() => { this.scrollTop = 999998; }, 60);
      });
    },
    async send() {
      const txt = this.text.trim();
      if (!txt) return;
      if (!this.active) return;
      try {
        await request("POST", "/api/chats/" + this.active.id + "/messages", {
          text: txt,
          from: this.user.name || this.user.account || "我"
        });
        const t = new Date();
        const hh = String(t.getHours()).padStart(2, "0");
        const mm = String(t.getMinutes()).padStart(2, "0");
        this.active.msgs.push({ from: this.user.name || "我", text: txt, time: hh + ":" + mm });
        this.active.last = txt;
        const row = this.chats.find((x) => x.id === this.active.id);
        if (row) row.last = txt;
        this.text = "";
        this.toBottom();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    async openCreate() {
      this.showCreate = true;
      this.newName = "";
      this.selected = [];
      if (!this.users.length) {
        try {
          const all = await request("GET", "/api/users");
          // 按端过滤成员候选：企业端不含家长/家校角色，家校端不含企业角色
          const allow = this.user.portal === "enterprise"
            ? ["企业导师", "企业教秘", "企业学员", "管理员"]
            : ["教师", "教秘", "学生", "家长", "管理员"];
          this.users = all.filter((u) => allow.includes(u.role) && u.status !== "停用");
        } catch (e) {
          uni.showToast({ title: e.message, icon: "none" });
        }
      }
    },
    toggleMember(name) {
      const i = this.selected.indexOf(name);
      if (i >= 0) this.selected.splice(i, 1);
      else this.selected.push(name);
    },
    async createChat() {
      if (!this.newName.trim()) return uni.showToast({ title: "请填写群聊名称", icon: "none" });
      if (!this.selected.length) return uni.showToast({ title: "请选择至少 1 名成员", icon: "none" });
      this.creating = true;
      try {
        await request("POST", "/api/chats", { name: this.newName.trim(), members: this.selected });
        uni.showToast({ title: "群聊已创建", icon: "success" });
        this.showCreate = false;
        await this.load();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.creating = false;
      }
    },
    async openInvite() {
      if (!this.active) return;
      const exist = String(this.active.members || "").split(",").map((s) => s.trim()).filter(Boolean);
      this.inviteSelected = [];
      this.showInvite = true;
      try {
        const all = await request("GET", "/api/users");
        const allow = this.user.portal === "enterprise"
          ? ["企业导师", "企业教秘", "企业学员", "管理员"]
          : ["教师", "教秘", "学生", "家长", "管理员"];
        this.inviteUsers = all.filter((u) => allow.includes(u.role) && u.status !== "停用" && !exist.includes(u.name));
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    toggleInvite(name) {
      const i = this.inviteSelected.indexOf(name);
      if (i >= 0) this.inviteSelected.splice(i, 1);
      else this.inviteSelected.push(name);
    },
    async addMembers() {
      if (!this.inviteSelected.length) return uni.showToast({ title: "请选择成员", icon: "none" });
      if (!this.active) return;
      this.inviting = true;
      try {
        const r = await request("PUT", "/api/chats/" + this.active.id + "/members", { members: this.inviteSelected });
        const list = r && Array.isArray(r.members) ? r.members : [];
        this.active.members = list.join(",");
        this.active.bind = "群成员 " + list.length + " 人";
        const row = this.chats.find((x) => x.id === this.active.id);
        if (row) {
          row.members = this.active.members;
          row.bind = this.active.bind;
        }
        uni.showToast({ title: "已邀请加入", icon: "success" });
        this.showInvite = false;
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.inviting = false;
      }
    }
  }
};
</script>

<style scoped>
.head { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.section-title { font-size: 34rpx; font-weight: 700; }
.mini-btn {
  font-size: 24rpx;
  color: #1f6f8b;
  background: #e8f2f6;
  border-radius: 20rpx;
  padding: 8rpx 20rpx;
  line-height: 1.4;
  margin: 0;
}
.item { margin-top: 12rpx; }
.c-name { font-size: 32rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.meta { margin-top: 8rpx; }
.last { margin-top: 10rpx; color: #4a626b; font-size: 27rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dot {
  min-width: 34rpx;
  height: 34rpx;
  line-height: 34rpx;
  padding: 0 8rpx;
  border-radius: 20rpx;
  background: #d9534f;
  color: #fff;
  font-size: 22rpx;
  text-align: center;
}

/* 聊天窗口 */
.chat-page { height: 100vh; display: flex; flex-direction: column; background: #f4f7f8; }
.chat-head {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 24rpx;
  background: #fff;
  border-bottom: 1rpx solid #e6edf0;
}
.back { font-size: 32rpx; color: #1f6f8b; }
.chat-title-box { flex: 1; }
.chat-title { font-size: 32rpx; font-weight: 600; }
.msgs { flex: 1; padding: 20rpx 24rpx; box-sizing: border-box; }
.msg { margin-bottom: 24rpx; display: flex; flex-direction: column; align-items: flex-start; }
.msg.mine { align-items: flex-end; }
.from { font-size: 24rpx; color: #7a8a92; margin-bottom: 6rpx; }
.bubble {
  max-width: 75%;
  background: #fff;
  border-radius: 16rpx;
  padding: 16rpx 20rpx;
  font-size: 29rpx;
  line-height: 1.5;
  color: #16363f;
  word-break: break-all;
}
.mine .bubble { background: #1f6f8b; color: #fff; }
.time { font-size: 22rpx; color: #a9bcc3; margin-top: 6rpx; }
.input-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx 24rpx;
  background: #fff;
  border-top: 1rpx solid #e6edf0;
}
.chat-input {
  flex: 1;
  height: 76rpx;
  border-radius: 38rpx;
  background: #f1f5f7;
  padding: 0 26rpx;
  font-size: 28rpx;
}
.send-btn {
  margin: 0;
  font-size: 27rpx;
  color: #fff;
  background: #1f6f8b;
  border-radius: 38rpx;
  padding: 0 30rpx;
  height: 76rpx;
  line-height: 76rpx;
}
.ph { color: #a9bcc3; }

/* 新建群聊弹层 */
.mask {
  position: fixed;
  inset: 0;
  background: rgba(16, 42, 54, 0.45);
  z-index: 50;
  display: flex;
  align-items: flex-end;
}
.sheet {
  width: 100%;
  background: #fff;
  border-radius: 22rpx 22rpx 0 0;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}
.sheet-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx;
  font-weight: 600;
}
.close { font-size: 40rpx; color: #7a8a92; }
.sheet-body { padding: 0 24rpx 30rpx; box-sizing: border-box; }
.field { margin-bottom: 22rpx; }
.label { font-size: 26rpx; color: #4a626b; display: block; margin-bottom: 10rpx; }
.input {
  height: 84rpx;
  border: 1rpx solid #dde7ea;
  border-radius: 12rpx;
  padding: 0 20rpx;
  background: #fafcfd;
  display: flex;
  align-items: center;
  font-size: 28rpx;
}
.member-list { max-height: 420rpx; }
.member {
  position: relative;
  padding: 16rpx 18rpx;
  border: 1rpx solid #e6edf0;
  border-radius: 12rpx;
  margin-bottom: 10rpx;
}
.member.active { border-color: #1f6f8b; background: #eef7fa; }
.member-name { font-size: 29rpx; font-weight: 600; }
.tick { position: absolute; right: 18rpx; top: 22rpx; color: #1f6f8b; font-size: 32rpx; }
</style>
