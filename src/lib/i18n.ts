import type { Locale } from "./types";

export const TRANSLATIONS: Record<
  Locale,
  {
    dir: "rtl" | "ltr";
    appName: string;
    tagline: string;
    nav: {
      dashboard: string;
      orders: string;
      accounting: string;
      expenses: string;
      inventory: string;
      delivery: string;
      returns: string;
      ai: string;
      reports: string;
      billing: string;
      admin: string;
      logout: string;
    };
    common: {
      save: string;
      cancel: string;
      delete: string;
      edit: string;
      add: string;
      search: string;
      exportExcel: string;
      exportCsv: string;
      exportPdf: string;
      importExcel: string;
      loading: string;
      noData: string;
      actions: string;
      total: string;
      status: string;
      date: string;
      amount: string;
      from: string;
      to: string;
      filter: string;
      reset: string;
      currency: string;
    };
    auth: {
      login: string;
      register: string;
      email: string;
      password: string;
      fullName: string;
      storeName: string;
      phone: string;
      wilaya: string;
      noAccount: string;
      haveAccount: string;
    };
  }
> = {
  ar: {
    dir: "rtl",
    appName: "ContaDZ",
    tagline: "نظام محاسبي ذكي للتجار الإلكترونيين",
    nav: {
      dashboard: "لوحة القيادة",
      orders: "إدارة الطلبات",
      accounting: "المحاسبة الذكية (SCF)",
      expenses: "إدارة المصاريف",
      inventory: "إدارة المخزون",
      delivery: "شركات التوصيل",
      returns: "تحليل المرتجعات",
      ai: "مساعد ContaDZ AI",
      reports: "التقارير والإحصائيات",
      billing: "الاشتراكات والفواتير",
      admin: "لوحة إدارة المنصة",
      logout: "تسجيل الخروج",
    },
    common: {
      save: "حفظ",
      cancel: "إلغاء",
      delete: "حذف",
      edit: "تعديل",
      add: "إضافة",
      search: "بحث...",
      exportExcel: "تصدير Excel",
      exportCsv: "تصدير CSV",
      exportPdf: "طباعة / PDF",
      importExcel: "استيراد Excel/CSV",
      loading: "جاري التحميل...",
      noData: "لا توجد بيانات بعد.",
      actions: "إجراءات",
      total: "الإجمالي",
      status: "الحالة",
      date: "التاريخ",
      amount: "المبلغ",
      from: "من",
      to: "إلى",
      filter: "تصفية",
      reset: "إعادة تعيين",
      currency: "دج",
    },
    auth: {
      login: "تسجيل الدخول",
      register: "إنشاء حساب جديد",
      email: "البريد الإلكتروني",
      password: "كلمة المرور",
      fullName: "الاسم الكامل",
      storeName: "اسم المتجر أو الشركة",
      phone: "رقم الهاتف",
      wilaya: "الولاية",
      noAccount: "ليس لديك حساب؟ أنشئ حساباً مجانياً",
      haveAccount: "لديك حساب بالفعل؟ سجّل الدخول",
    },
  },
  fr: {
    dir: "ltr",
    appName: "ContaDZ",
    tagline: "Comptabilité intelligente pour l'e-commerce en Algérie",
    nav: {
      dashboard: "Tableau de bord",
      orders: "Commandes",
      accounting: "Comptabilité SCF",
      expenses: "Dépenses",
      inventory: "Stock & Produits",
      delivery: "Transporteurs",
      returns: "Analyse retours",
      ai: "ContaDZ AI",
      reports: "Rapports",
      billing: "Abonnements",
      admin: "Administration",
      logout: "Déconnexion",
    },
    common: {
      save: "Enregistrer",
      cancel: "Annuler",
      delete: "Supprimer",
      edit: "Modifier",
      add: "Ajouter",
      search: "Rechercher...",
      exportExcel: "Exporter Excel",
      exportCsv: "Exporter CSV",
      exportPdf: "Imprimer / PDF",
      importExcel: "Importer Excel/CSV",
      loading: "Chargement...",
      noData: "Aucune donnée disponible.",
      actions: "Actions",
      total: "Total",
      status: "Statut",
      date: "Date",
      amount: "Montant",
      from: "Du",
      to: "Au",
      filter: "Filtrer",
      reset: "Réinitialiser",
      currency: "DZD",
    },
    auth: {
      login: "Connexion",
      register: "Créer un compte",
      email: "E-mail",
      password: "Mot de passe",
      fullName: "Nom complet",
      storeName: "Nom de la boutique",
      phone: "Téléphone",
      wilaya: "Wilaya",
      noAccount: "Pas encore de compte ? Inscrivez-vous",
      haveAccount: "Déjà inscrit ? Connectez-vous",
    },
  },
  en: {
    dir: "ltr",
    appName: "ContaDZ",
    tagline: "Smart accounting for Algerian e-commerce",
    nav: {
      dashboard: "Dashboard",
      orders: "Orders",
      accounting: "Smart Accounting",
      expenses: "Expenses",
      inventory: "Inventory",
      delivery: "Delivery Carriers",
      returns: "Returns Analysis",
      ai: "ContaDZ AI",
      reports: "Reports",
      billing: "Billing & Plans",
      admin: "Platform Admin",
      logout: "Sign Out",
    },
    common: {
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",
      edit: "Edit",
      add: "Add",
      search: "Search...",
      exportExcel: "Export Excel",
      exportCsv: "Export CSV",
      exportPdf: "Print / PDF",
      importExcel: "Import Excel/CSV",
      loading: "Loading...",
      noData: "No data yet.",
      actions: "Actions",
      total: "Total",
      status: "Status",
      date: "Date",
      amount: "Amount",
      from: "From",
      to: "To",
      filter: "Filter",
      reset: "Reset",
      currency: "DZD",
    },
    auth: {
      login: "Sign In",
      register: "Create Account",
      email: "Email",
      password: "Password",
      fullName: "Full Name",
      storeName: "Store / Company Name",
      phone: "Phone",
      wilaya: "Wilaya",
      noAccount: "No account yet? Start free trial",
      haveAccount: "Already have an account? Sign in",
    },
  },
};
