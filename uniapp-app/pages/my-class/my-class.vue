<template>
  <view class="page">
    <view class="card head">
      <view class="row-between">
        <view>
          <view class="section-title">我的班级</view>
          <view class="muted">{{ isTeacher ? "班级 / 培训班" : "已加入的班级" }}</view>
        </view>
        <button v-if="isTeacher" class="mini-btn" @click="openAdd">＋ 拉学生进班</button>
      </view>
    </view>

    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!list.length" class="empty">{{ isTeacher ? "暂无班级" : "还未加入班级" }}</view>

    <view class="card item" v-for="c in list" :key="c.key" @click="openMembers(c)">
      <view class="row-between">
        <view class="c-name">{{ c.name }}</view>
        <view class="badge">{{ c.status }}</view>
      </view>
      <view class="muted meta">{{ c.teacher }}<text v-if="c.courses"> · {{ c.courses }} 门课程</text></view>
      <view v-if="c.students" class="muted meta">学员 {{ c.students }} 人<text v-if="c.plan"> · {{ c.plan }}</text></view>
      <view v-if="c.invited" class="muted meta">老师邀请加入</view>
    </view>

    <!-- 拉学生进班 -->
    <view v-if="showAdd" class="mask" @click="showAdd = false">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>拉学生进班</text>
          <text class="close" @click="showAdd = false">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="field">
            <text class="label">选择班级</text>
            <picker :range="classNames" @change="onClassChange">
              <view class="input">{{ addClass || "请选择班级" }}</view>
            </picker>
          </view>
          <view class="field">
            <text class="label">选择学生（已选 {{ addSelected.length }} 人）</text>
            <scroll-view scroll-y class="member-list">
              <view
                v-for="u in students"
                :key="u.account"
                class="member"
                :class="{ active: addSelected.includes(u.name) }"
                @click="toggleAdd(u.name)"
              >
                <view class="member-name">{{ u.name }}</view>
                <view class="muted">{{ u.role }} · {{ u.dept || "—" }}</view>
                <view v-if="addSelected.includes(u.name)" class="tick">✓</view>
              </view>
              <view v-if="!students.length" class="muted">暂无可选学生</view>
            </scroll-view>
          </view>
          <button class="btn-primary" :loading="adding" @click="addMembers">加入班级</button>
        </scroll-view>
      </view>
    </view>

    <!-- 成员名单 -->
    <view v-if="showMembers" class="mask" @click="showMembers = false">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>{{ membersClass ? membersClass.name : "" }} · 成员</text>
          <text class="close" @click="showMembers = false">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view v-if="!members.length" class="empty">暂无成员</view>
          <view v-for="m in members" :key="m.id" class="member-row">
            <view>
              <view class="member-name">{{ m.student }}</view>
              <view class="muted">{{ m.teacher }}<text v-if="m.teacher_account">（{{ m.teacher_account }}）</text> 邀请 · {{ m.created }}</view>
            </view>
            <text v-if="isTeacher" class="del" @click="removeMember(m)">移出</text>
          </view>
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
      list: [],
      loading: true,
      showAdd: false,
      classNames: [],
      addClass: "",
      students: [],
      addSelected: [],
      adding: false,
      showMembers: false,
      membersClass: null,
      members: []
    };
  },
  computed: {
    isTeacher() {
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
        if (this.isTeacher) {
          const classes = await request("GET", "/api/classes");
          const products = await request("GET", "/api/products");
          const map = {};
          (classes || []).forEach((c) => {
            map[c.name] = {
              key: c.id,
              name: c.name,
              teacher: c.teacher,
              students: c.students || 0,
              plan: c.plan || "",
              status: c.status || ""
            };
          });
          (products || []).forEach((p) => {
            const g = (p.group_type || "").trim();
            if (!g || map[g]) return;
            map[g] = { key: "g-" + g, name: g, teacher: p.teacher, courses: 0, status: "课程班" };
          });
          Object.values(map).forEach((c) => {
            if (!c.courses) {
              const n = (products || []).filter((p) => p.group_type && p.group_type.trim() === c.name).length;
              c.courses = n;
            }
          });
          this.list = Object.values(map);
        } else {
          const bought = await request("GET", "/api/products/bought?name=" + encodeURIComponent(this.user.name || ""));
          const invited = await request("GET", "/api/class-members?student=" + encodeURIComponent(this.user.name || ""));
          const map = {};
          (bought || []).forEach((p) => {
            const g = (p.group_type || "").trim();
            if (!g) return;
            if (!map[g]) map[g] = { key: g, name: g, teacher: p.teacher, courses: 0, status: "已加入" };
            map[g].courses += 1;
          });
          (invited || []).forEach((m) => {
            const g = m.class_name;
            if (!map[g]) map[g] = { key: g, name: g, teacher: m.teacher || "", courses: 0, status: "已加入", invited: true };
            else map[g].invited = true;
          });
          this.list = Object.values(map);
        }
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.loading = false;
      }
    },
    async openAdd() {
      this.showAdd = true;
      this.addSelected = [];
      this.addClass = "";
      try {
        const classes = await request("GET", "/api/classes");
        const products = await request("GET", "/api/products");
        const names = [];
        (classes || []).forEach((c) => { if (!names.includes(c.name)) names.push(c.name); });
        (products || []).forEach((p) => {
          const g = (p.group_type || "").trim();
          if (g && !names.includes(g)) names.push(g);
        });
        this.classNames = names;
        if (names.length) this.addClass = names[0];
        const users = await request("GET", "/api/users");
        this.students = (users || []).filter((u) => ["学生", "企业学员"].includes(u.role) && u.status !== "停用");
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    onClassChange(e) {
      this.addClass = this.classNames[Number(e.detail.value)] || "";
    },
    toggleAdd(name) {
      const i = this.addSelected.indexOf(name);
      if (i >= 0) this.addSelected.splice(i, 1);
      else this.addSelected.push(name);
    },
    async addMembers() {
      if (!this.addClass) return uni.showToast({ title: "请选择班级", icon: "none" });
      if (!this.addSelected.length) return uni.showToast({ title: "请选择学生", icon: "none" });
      this.adding = true;
      let okCount = 0;
      let failCount = 0;
      try {
        for (const name of this.addSelected) {
          try {
            await request("POST", "/api/class-members", { class_name: this.addClass, student: name, teacher: this.user.name });
            okCount++;
          } catch (e) {
            failCount++;
          }
        }
        uni.showToast({ title: `已加入 ${okCount} 人${failCount ? "（" + failCount + " 人已存在/失败）" : ""}`, icon: "none" });
        this.showAdd = false;
        await this.load();
      } finally {
        this.adding = false;
      }
    },
    async openMembers(c) {
      this.membersClass = c;
      this.showMembers = true;
      try {
        this.members = await request("GET", "/api/class-members?class=" + encodeURIComponent(c.name));
      } catch (e) {
        this.members = [];
      }
    },
    async removeMember(m) {
      try {
        await request("DELETE", "/api/class-members/" + m.id);
        this.members = this.members.filter((x) => x.id !== m.id);
        uni.showToast({ title: "已移出", icon: "none" });
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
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
  margin: 0;
  font-size: 24rpx;
  color: #1f6f8b;
  background: #e8f2f6;
  border-radius: 30rpx;
  padding: 8rpx 24rpx;
  line-height: 1.6;
}
.item { margin-top: 12rpx; }
.c-name { font-size: 32rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.meta { margin-top: 8rpx; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; background: #e8f2f6; color: #1f6f8b; }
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
  font-size: 28rpx;
  display: flex;
  align-items: center;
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
.member-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f0f4f6;
}
.del { color: #c0392b; font-size: 25rpx; }
</style>
