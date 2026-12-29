<template>
  <view class="login-page">
    <view class="brand">
      <view class="logo">学</view>
      <view class="brand-title">在线学习管理系统</view>
      <view class="brand-sub">课程资源 · 在线学习 · 考试测评 · 成绩证书 · 家校互动</view>
    </view>

    <view class="card form-card">
      <view class="section-title">选择登录端</view>
      <view class="portal-grid">
        <view
          v-for="p in portals"
          :key="p.value"
          class="portal-opt"
          :class="{ active: portal === p.value }"
          @click="selectPortal(p.value)"
        >
          <view class="portal-name">{{ p.label }}</view>
        </view>
      </view>

      <view class="sub-block" v-if="['home', 'enterprise'].includes(portal)">
        <view class="section-title">身份选择</view>
        <view class="portal-grid">
          <view
            v-for="s in subOptions"
            :key="s.value"
            class="portal-opt"
            :class="{ active: subRole === s.value }"
            @click="pickSub(s)"
          >
            <view class="portal-name">{{ s.label }}</view>
          </view>
        </view>
      </view>

      <block v-if="portal !== 'guest'">
        <view class="field">
          <text class="label">账号</text>
          <input v-model="account" class="input" placeholder="请输入账号" placeholder-class="ph" />
        </view>
        <view class="field">
          <text class="label">密码</text>
          <input v-model="pass" class="input" password placeholder="请输入密码" placeholder-class="ph" />
        </view>
      </block>
      <block v-else>
        <view class="section-title" style="margin-top:12px">浏览板块</view>
        <view class="portal-grid">
          <view
            v-for="g in guestPortals"
            :key="g.value"
            class="portal-opt"
            :class="{ active: guestPortal === g.value }"
            @click="guestPortal = g.value"
          >
            <view class="portal-name">{{ g.label }}</view>
          </view>
        </view>
      </block>

      <view v-if="error" class="err">{{ error }}</view>
      <button class="btn-primary login-btn" :loading="loading" @click="doLogin">登 录</button>
      <view class="server-line" @click="openServer">
        <text class="muted">服务器：{{ serverLabel }}</text>
      </view>
    </view>

    <!-- 服务器设置 -->
    <view v-if="showServer" class="mask" @click="showServer = false">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>服务器地址</text>
          <text class="close" @click="showServer = false">×</text>
        </view>
        <view class="sheet-body">
          <input v-model="serverInput" class="input" placeholder="如 https://xxxx.trycloudflare.com" placeholder-class="ph" />
          <view class="muted server-tip">留空使用默认地址（10.202.92.50:3000）</view>
          <view class="server-actions">
            <button class="btn-primary" @click="saveServer">保存</button>
            <button class="btn-ghost" @click="showServer = false">取消</button>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { request, setToken, setUser } from "../../common/request";

export default {
  data() {
    return {
      portals: [
        { value: "admin", label: "管理员端", desc: "运维 · 账号 · 报表" },
        { value: "home", label: "家校端", desc: "教师 · 学生 · 家长" },
        { value: "enterprise", label: "企业端", desc: "导师 · 学员 · 存档" },
        { value: "guest", label: "游客", desc: "免密只读浏览" }
      ],
      // 各端下的子身份：点选后预填对应默认账号（真实身份以后端账号角色为准）
      subMap: {
        home: [
          { value: "学生", label: "我是学生", desc: "选课 · 交作业 · 看成绩", account: "stu01" },
          { value: "教师", label: "我是老师", desc: "授课 · 批阅 · 录分发证", account: "wangh" },
          { value: "家长", label: "我是家长", desc: "查看成绩 · 家校沟通", account: "parent01" }
        ],
        enterprise: [
          { value: "企业导师", label: "我是企业导师", desc: "企业指导 · 作业存档", account: "mentor01" },
          { value: "企业教秘", label: "我是企业教秘", desc: "企业通知 · 群聊 · 事务", account: "entsec" },
          { value: "企业学员", label: "我是企业学员", desc: "企业学习 · 提交作业", account: "trainee01" }
        ]
      },
      guestPortals: [
        { value: "home", label: "家校端" },
        { value: "enterprise", label: "企业端" }
      ],
      portal: "home",
      subRole: "学生",
      guestPortal: "home",
      account: "stu01",
      pass: "123456",
      error: "",
      loading: false,
      server: uni.getStorageSync("elms_server") || "",
      serverInput: "",
      showServer: false
    };
  },
  computed: {
    subOptions() {
      return this.subMap[this.portal] || [];
    },
    serverLabel() {
      return this.server || "默认（局域网）";
    }
  },
  methods: {
    selectPortal(value) {
      this.portal = value;
      const opts = this.subMap[value] || [];
      if (opts.length) {
        this.pickSub(opts[0]);
      } else if (value === "admin") {
        this.account = "admin";
        this.pass = "123456";
      }
    },
    pickSub(s) {
      this.subRole = s.value;
      this.account = s.account;
      this.pass = "123456";
      this.error = "";
    },
    openServer() {
      this.serverInput = this.server;
      this.showServer = true;
    },
    saveServer() {
      const v = (this.serverInput || "").trim().replace(/\/+$/, "");
      if (v) uni.setStorageSync("elms_server", v);
      else uni.removeStorageSync("elms_server");
      this.server = v;
      this.showServer = false;
      uni.showToast({ title: v ? "已保存，重新登录生效" : "已恢复默认地址", icon: "none" });
    },
    async doLogin() {
      this.error = "";
      if (this.portal !== "guest" && (!this.account || !this.pass)) {
        this.error = "请填写账号与密码";
        return;
      }
      this.loading = true;
      try {
        const body = { portal: this.portal };
        if (this.portal === "guest") {
          body.guestPortal = this.guestPortal;
        } else {
          body.account = this.account.trim();
          body.pass = this.pass;
          body.subRole = this.subRole;
        }
        const data = await request("POST", "/api/login", body);
        setToken(data.token || "guest-" + Date.now());
        setUser(data);
        if (data.warning) uni.showToast({ title: data.warning, icon: "none", duration: 2000 });
        uni.reLaunch({ url: "/pages/home/home" });
      } catch (e) {
        this.error = e.message || "登录失败";
      } finally {
        this.loading = false;
      }
    }
  }
};
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  padding: 40rpx 28rpx;
  box-sizing: border-box;
}
.brand {
  text-align: center;
  margin: 30rpx 0 36rpx;
}
.logo {
  width: 88rpx;
  height: 88rpx;
  border-radius: 24rpx;
  background: #1f6f8b;
  color: #fff;
  font-size: 44rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 18rpx;
}
.brand-title {
  font-size: 48rpx;
  font-weight: 700;
  color: #16363f;
}
.brand-sub {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #7a8a92;
}
.form-card {
  margin: 0;
}
.section-title {
  font-size: 30rpx;
  font-weight: 600;
  margin-bottom: 16rpx;
}
.portal-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}
.portal-opt {
  flex: 1 1 44%;
  border: 1rpx solid #dde7ea;
  border-radius: 12rpx;
  padding: 16rpx;
  box-sizing: border-box;
}
.portal-opt.active {
  border-color: #1f6f8b;
  background: #eef6f8;
}
.portal-name {
  font-size: 28rpx;
  font-weight: 600;
}
.portal-desc {
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #7a8a92;
}
.field {
  margin-top: 20rpx;
}
.sub-block {
  margin-top: 22rpx;
}
.label {
  font-size: 26rpx;
  color: #4a626b;
  display: block;
  margin-bottom: 10rpx;
}
.input {
  height: 88rpx;
  border: 1rpx solid #dde7ea;
  border-radius: 12rpx;
  padding: 0 20rpx;
  background: #fafcfd;
}
.ph {
  color: #a9bcc3;
}
.err {
  margin-top: 18rpx;
  color: #d9534f;
  font-size: 26rpx;
}
.login-btn {
  margin-top: 28rpx;
}
.tip {
  margin-top: 18rpx;
  text-align: center;
  font-size: 22rpx;
}
.server-line {
  margin-top: 18rpx;
  text-align: center;
  font-size: 24rpx;
}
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
  padding-bottom: 30rpx;
}
.sheet-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx;
  font-weight: 600;
}
.close {
  font-size: 40rpx;
  color: #7a8a92;
}
.sheet-body {
  padding: 0 24rpx;
}
.server-tip {
  margin-top: 10rpx;
}
.server-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}
.server-actions .btn-primary { flex: 1; }
.server-actions .btn-ghost {
  flex: 1;
  background: #e8f2f6;
  color: #1f6f8b;
  border-radius: 10px;
  font-size: 15px;
  padding: 12rpx 0;
}
</style>
