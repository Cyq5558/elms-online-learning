<template>
  <view class="page">
    <!-- 教师 / 教秘：发布公告 -->
    <view class="card" v-if="canWrite">
      <view class="section-title">发布公告</view>
      <view class="field">
        <text class="label">接收组织 / 成员</text>
        <view class="input picker" @click="openTargetPicker">{{ form.target || "点击选择组织与成员" }}</view>
      </view>
      <view class="field">
        <text class="label">公告标题</text>
        <input v-model="form.title" class="input" placeholder="请输入标题" placeholder-class="ph" />
      </view>
      <view class="field">
        <text class="label">公告正文</text>
        <textarea v-model="form.body" class="area" placeholder="请输入正文内容" placeholder-class="ph" />
      </view>
      <button class="btn-primary" :loading="posting" @click="publish">发布公告</button>
    </view>

    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!list.length" class="empty">暂无消息通知</view>

    <view class="card item" v-for="m in list" :key="m.id">
      <view class="row-between">
        <view class="m-title">{{ m.title }}</view>
        <view class="muted">{{ m.time }}</view>
      </view>
      <view class="muted target">发送对象：{{ m.target }}</view>
      <view class="body">{{ m.body }}</view>
      <view v-if="canWrite" class="del" @click="del(m)">删除</view>
    </view>

    <!-- 选择接收对象 -->
    <view v-if="showTarget" class="mask" @click="showTarget = false">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>选择接收对象</text>
          <text class="close" @click="showTarget = false">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="field">
            <text class="label">组织</text>
            <picker :range="orgNames" @change="onOrgChange">
              <view class="input">{{ currentOrg }}</view>
            </picker>
          </view>
          <view class="field">
            <text class="label">成员（已选 {{ selectedMembers.length }} 人）</text>
            <scroll-view scroll-y class="member-list">
              <view
                v-for="m in orgMembers"
                :key="m.name"
                class="member"
                :class="{ active: selectedMembers.includes(m.name) }"
                @click="toggleMember(m.name)"
              >
                <view class="member-name">{{ m.name }}</view>
                <view class="muted">{{ m.source }}</view>
                <view v-if="selectedMembers.includes(m.name)" class="tick">✓</view>
              </view>
              <view v-if="!orgMembers.length" class="muted">该组织暂无成员</view>
            </scroll-view>
          </view>
          <view class="row-actions">
            <button class="mini-btn" @click="selectAllMembers">全选</button>
            <button class="mini-btn" @click="selectedMembers = []">清空</button>
          </view>
          <button class="btn-primary confirm" @click="confirmTarget">确定</button>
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
      list: [],
      loading: true,
      posting: false,
      user: {},
      form: { target: "全体学生", title: "", body: "" },
      showTarget: false,
      orgNames: [],
      currentOrg: "全体学生",
      orgMembers: [],
      selectedMembers: []
    };
  },
  computed: {
    canWrite() {
      return ["教师", "教秘", "企业导师", "企业教秘"].includes(this.user.role);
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
        this.list = await request("GET", "/api/messages");
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.loading = false;
      }
    },
    async openTargetPicker() {
      this.showTarget = true;
      this.selectedMembers = [];
      try {
        const classes = await request("GET", "/api/classes");
        const products = await request("GET", "/api/products");
        const names = ["全体学生"];
        (classes || []).forEach((c) => { if (c.name && !names.includes(c.name)) names.push(c.name); });
        (products || []).forEach((p) => {
          const g = (p.group_type || "").trim();
          if (g && !names.includes(g)) names.push(g);
        });
        this.orgNames = names;
        if (!names.includes(this.currentOrg)) this.currentOrg = "全体学生";
        await this.loadMembers();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    async loadMembers() {
      try {
        this.orgMembers = await request("GET", "/api/org-members?org=" + encodeURIComponent(this.currentOrg));
      } catch (e) {
        this.orgMembers = [];
      }
    },
    onOrgChange(e) {
      this.currentOrg = this.orgNames[Number(e.detail.value)] || "全体学生";
      this.selectedMembers = [];
      this.loadMembers();
    },
    toggleMember(name) {
      const i = this.selectedMembers.indexOf(name);
      if (i >= 0) this.selectedMembers.splice(i, 1);
      else this.selectedMembers.push(name);
    },
    selectAllMembers() {
      this.selectedMembers = this.orgMembers.map((m) => m.name);
    },
    confirmTarget() {
      if (this.currentOrg === "全体学生") {
        this.form.target = "全体学生";
      } else if (this.selectedMembers.length) {
        this.form.target = `${this.currentOrg}：${this.selectedMembers.join("、")}`;
      } else {
        this.form.target = this.currentOrg;
      }
      this.showTarget = false;
    },
    async publish() {
      if (!this.form.title.trim()) return uni.showToast({ title: "请填写公告标题", icon: "none" });
      this.posting = true;
      try {
        await request("POST", "/api/messages", {
          title: this.form.title.trim(),
          target: this.form.target.trim() || "全体学生",
          body: this.form.body.trim()
        });
        uni.showToast({ title: "公告已发布", icon: "success" });
        this.form = { target: this.form.target, title: "", body: "" };
        await this.load();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.posting = false;
      }
    },
    del(m) {
      uni.showModal({
        title: "删除公告",
        content: "确认删除《" + m.title + "》？",
        success: async (r) => {
          if (!r.confirm) return;
          try {
            await request("DELETE", "/api/messages/" + m.id);
            await this.load();
          } catch (e) {
            uni.showToast({ title: e.message, icon: "none" });
          }
        }
      });
    }
  }
};
</script>

<style scoped>
.section-title { font-size: 30rpx; font-weight: 600; margin-bottom: 20rpx; }
.field { margin-bottom: 22rpx; }
.label { font-size: 26rpx; color: #4a626b; display: block; margin-bottom: 10rpx; }
.input {
  height: 88rpx;
  border: 1rpx solid #dde7ea;
  border-radius: 12rpx;
  padding: 0 20rpx;
  background: #fafcfd;
  display: flex;
  align-items: center;
  font-size: 28rpx;
}
.picker { color: #16363f; }
.area {
  width: 100%;
  min-height: 180rpx;
  border: 1rpx solid #dde7ea;
  border-radius: 12rpx;
  padding: 18rpx 20rpx;
  background: #fafcfd;
  box-sizing: border-box;
}
.ph { color: #a9bcc3; }
.item { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.m-title { font-size: 30rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.target { margin-top: 8rpx; }
.body { margin-top: 10rpx; color: #4a626b; line-height: 1.6; }
.del { margin-top: 12rpx; color: #c0392b; font-size: 26rpx; text-align: right; }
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
  max-height: 82vh;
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
.row-actions { display: flex; gap: 16rpx; margin-top: 6rpx; }
.mini-btn {
  flex: 1;
  margin: 0;
  font-size: 25rpx;
  color: #1f6f8b;
  background: #e8f2f6;
  border-radius: 12rpx;
  padding: 12rpx 0;
  line-height: 1.6;
}
.confirm { margin-top: 18rpx; }
</style>
