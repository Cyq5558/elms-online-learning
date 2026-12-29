<template>
  <view class="page">
    <view class="card">
      <view class="field">
        <text class="label">学员姓名</text>
        <input v-model="student" class="input" placeholder="请输入姓名" placeholder-class="ph" />
      </view>

      <view class="field">
        <text class="label">所属作业 / 考试</text>
        <picker :range="examNames" @change="onExamChange">
          <view class="input picker">{{ examNames[examIndex] || "请选择作业" }}</view>
        </picker>
        <view v-if="currentPaper" class="paper-tip">题目构成：{{ currentPaper }}</view>
      </view>

      <view class="field">
        <text class="label">文字作答</text>
        <textarea v-model="content" class="area" placeholder="输入文字作答" placeholder-class="ph" />
      </view>

      <view class="field">
        <view class="row-between">
          <text class="label">作业附件</text>
          <text class="muted">{{ files.length }}/6</text>
        </view>

        <view v-for="(f, i) in files" :key="i" class="file-row">
          <view class="file-info">
            <text class="file-name">{{ f.name }}</text>
            <text class="file-kind">{{ kindLabel(f.kind) }}</text>
          </view>
          <text class="del" @click="removeFile(i)">删除</text>
        </view>

        <view class="upload-actions">
          <button class="mini-btn" :disabled="uploading || files.length >= 6" @click="chooseImages">＋ 图片</button>
          <button class="mini-btn" :disabled="uploading || files.length >= 6" @click="chooseFiles">＋ 文件 / 音频</button>
        </view>
        <view v-if="uploading" class="muted">附件上传中…</view>
      </view>

      <view class="field">
        <text class="label">作业视频</text>
        <view class="upload-box" @click="chooseVideo">
          <text v-if="!videoName" class="ph">点击选择视频</text>
          <block v-else>
            <view class="file-name">{{ videoName }}</view>
            <view class="muted">{{ fileSizeText }}</view>
          </block>
        </view>
      </view>

      <button class="btn-primary submit" :loading="submitting" @click="submit">提交作业</button>
    </view>
  </view>
</template>

<script>
import { request, uploadFile, getUser } from "../../common/request";

export default {
  data() {
    return {
      student: "",
      exams: [],
      examNames: [],
      examIndex: 0,
      content: "",
      files: [],
      uploading: false,
      videoPath: "",
      videoName: "",
      fileSizeText: "",
      submitting: false
    };
  },
  computed: {
    currentPaper() {
      const e = this.exams[this.examIndex];
      return e && e.paper ? e.paper : "";
    }
  },
  onLoad() {
    const u = getUser() || {};
    this.student = u.name || "";
    this.loadExams();
  },
  methods: {
    async loadExams() {
      try {
        this.exams = await request("GET", "/api/exams");
        this.examNames = this.exams.map((e) => e.name);
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    onExamChange(e) {
      this.examIndex = Number(e.detail.value);
    },
    kindLabel(kind) {
      return { image: "图片", audio: "音频", file: "文件" }[kind] || "文件";
    },
    async chooseImages() {
      const remain = 6 - this.files.length;
      if (remain <= 0) return uni.showToast({ title: "最多 6 个附件", icon: "none" });
      uni.chooseImage({
        count: remain,
        sizeType: ["compressed"],
        sourceType: ["album", "camera"],
        success: async (res) => {
          const paths = res.tempFilePaths || [];
          const start = this.files.length;
          const list = paths.map((p, i) => {
            const ext = (String(p).match(/\.(jpg|jpeg|png|gif|webp)$/i) || [".jpg"])[0];
            return { path: p, name: "图片" + (start + i + 1) + ext };
          });
          await this.uploadList(list, "image");
        }
      });
    },
    chooseFiles() {
      const remain = 6 - this.files.length;
      if (remain <= 0) return uni.showToast({ title: "最多 6 个附件", icon: "none" });
      const pick = uni.chooseMessageFile || uni.chooseFile;
      if (!pick) return uni.showToast({ title: "当前环境暂不支持选择文件", icon: "none" });
      pick({
        count: remain,
        type: "all",
        success: async (res) => {
          const list = (res.tempFiles && res.tempFiles.length)
            ? res.tempFiles
            : (res.tempFilePaths || []).map((p) => ({ path: p }));
          await this.uploadList(list, "");
        }
      });
    },
    async uploadList(list, forceKind) {
      if (!list.length) return;
      this.uploading = true;
      try {
        for (const f of list) {
          const path = f.path || f.tempFilePath;
          if (!path) continue;
          const r = await uploadFile("/api/upload/file", path, "file");
          const kind = forceKind || r.kind || "file";
          const name = f.name || r.name || ("附件" + (this.files.length + 1));
          this.files.push({ url: r.url, name, kind });
        }
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.uploading = false;
      }
    },
    removeFile(i) {
      this.files.splice(i, 1);
    },
    chooseVideo() {
      uni.chooseVideo({
        sourceType: ["album", "camera"],
        maxDuration: 120,
        success: (res) => {
          this.videoPath = res.tempFilePath;
          this.videoName = res.tempFile && res.tempFile.name ? res.tempFile.name : "作业视频";
          this.fileSizeText = this.formatSize(res.size);
        },
        fail: () => {}
      });
    },
    formatSize(b) {
      if (!b) return "";
      if (b < 1024) return b + "B";
      if (b < 1048576) return (b / 1024).toFixed(1) + "KB";
      return (b / 1048576).toFixed(1) + "MB";
    },
    async submit() {
      if (!this.student) return uni.showToast({ title: "请填写学员姓名", icon: "none" });
      if (!this.examNames.length) return uni.showToast({ title: "暂无可选作业", icon: "none" });
      if (!this.content.trim() && !this.files.length && !this.videoPath) {
        return uni.showToast({ title: "请填写文字作答或上传附件", icon: "none" });
      }
      if (this.uploading) return uni.showToast({ title: "附件仍在上传，请稍候", icon: "none" });

      this.submitting = true;
      try {
        let videoUrl = "";
        let videoName = "";
        if (this.videoPath) {
          const up = await uploadFile("/api/upload/video", this.videoPath, "file");
          videoUrl = up.url;
          videoName = up.name;
        }

        const res = await request("POST", "/api/answers/submit", {
          student: this.student,
          exam: this.examNames[this.examIndex],
          content: this.content.trim(),
          files: this.files.map((f) => ({ url: f.url, name: f.name, kind: f.kind })),
          video_url: videoUrl,
          video_name: videoName
        });

        const auto = res && res.auto;
        uni.showToast({ title: auto ? "提交成功，已自动评分" : "提交成功，等待批改", icon: "success" });
        setTimeout(() => uni.navigateBack(), 900);
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.submitting = false;
      }
    }
  }
};
</script>

<style scoped>
.field { margin-bottom: 24rpx; }
.label { font-size: 26rpx; color: #4a626b; display: block; margin-bottom: 10rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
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
.area {
  width: 100%;
  min-height: 180rpx;
  border: 1rpx solid #dde7ea;
  border-radius: 12rpx;
  padding: 18rpx 20rpx;
  background: #fafcfd;
  box-sizing: border-box;
  font-size: 28rpx;
}
.ph { color: #a9bcc3; }
.picker { color: #16363f; }
.paper-tip { margin-top: 8rpx; font-size: 23rpx; color: #8a5a00; }
.upload-box {
  border: 2rpx dashed #b9cfd6;
  border-radius: 12rpx;
  padding: 36rpx 20rpx;
  text-align: center;
  background: #fafcfd;
}
.file-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 1rpx solid #e6edf0;
  border-radius: 12rpx;
  padding: 14rpx 18rpx;
  margin-bottom: 10rpx;
  background: #fbfdfe;
}
.file-info { flex: 1; padding-right: 14rpx; }
.file-name { font-size: 27rpx; font-weight: 600; display: block; }
.file-kind { font-size: 22rpx; color: #1f6f8b; }
.del { color: #c0392b; font-size: 25rpx; }
.upload-actions { display: flex; gap: 16rpx; margin-top: 8rpx; }
.mini-btn {
  margin: 0;
  flex: 1;
  font-size: 26rpx;
  color: #1f6f8b;
  background: #e8f2f6;
  border-radius: 12rpx;
  padding: 14rpx 0;
  line-height: 1.4;
}
.submit { margin-top: 12rpx; }
</style>
