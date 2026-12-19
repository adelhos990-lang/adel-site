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
    apiKey: "PASTE_API_KEY",
    authDomain: "PASTE_PROJECT.firebaseapp.com",
    projectId: "PASTE_PROJECT_ID",
    storageBucket: "PASTE_PROJECT.appspot.com",
    messagingSenderId: "PASTE_SENDER_ID",
    appId: "PASTE_APP_ID"
  },

  /* إيميلك إنت — هو الأدمن الوحيد.
     نفس الإيميل لازم يتكتب كمان في firestore.rules (سطر ADMIN_EMAIL). */
  adminEmail: "PASTE_YOUR_EMAIL",

  /* المشاهدة بتتحسب بعد كام ثانية تشغيل فعلي. 180 = 3 دقايق. */
  viewSeconds: 180,

  /* كل جزء بيتفتح كام مرة للطالب الواحد.
     لو غيّرت الرقم ده، غيّره كمان في firestore.rules (سطر MAX_VIEWS). */
  maxViews: 3

};
