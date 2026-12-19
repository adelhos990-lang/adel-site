/* ==========================================================================
   إعدادات Firebase — المكان الوحيد اللي هتعدّل فيه
   ==========================================================================
   المستر عادل: املا الخانات اللي تحت من Firebase Console:
   Project settings (الترس اللي فوق) ← Your apps ← Web app ← Config.

   لو لسه فاضي (PASTE...) الموقع هيشتغل عادي بالحصص القديمة بس من غير
   حسابات ولا قفل، ومش هيدّي أي رسالة خطأ للطلبة.
   ========================================================================== */
window.AH_CONFIG = {

  firebase: {
    apiKey: "AIzaSyCPEJO40XpoA2_2y72W7TNIZ35l0Cq1R4k",
  authDomain: "adel-platform.firebaseapp.com",
  projectId: "adel-platform",
  storageBucket: "adel-platform.firebasestorage.app",
  messagingSenderId: "548151503244",
  appId: "1:548151503244:web:056f0b0688f34b10320ea9"
  },

  /* إيميلك إنت — هو الأدمن الوحيد.
     نفس الإيميل لازم يتكتب كمان في firestore.rules (سطر ADMIN_EMAIL). */
  adminEmail: "adelhos2030@gmail.com",

  /* المشاهدة بتتحسب بعد كام ثانية تشغيل فعلي. 180 = 3 دقايق. */
  viewSeconds: 180,

  /* كل جزء بيتفتح كام مرة للطالب الواحد.
     لو غيّرت الرقم ده، غيّره كمان في firestore.rules (سطر MAX_VIEWS). */
  maxViews: 3

};
