import { Link } from "@tanstack/react-router";
import { BookOpen, Hand, MessageSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NcBadge } from "@/components/NcBadge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCatalog } from "@/lib/catalog";

export default function Home() {
  const { t } = useTranslation();
  const { data } = useCatalog();
  return (
    <div className="space-y-10">
      <section className="max-w-3xl space-y-4">
        <h1 className="text-4xl font-semibold leading-tight text-teal-950 md:text-5xl">{t("home.title")}</h1>
        <p className="text-lg text-muted">{t("home.lead")}</p>
      </section>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Card className="flex flex-col gap-3">
          <Hand aria-hidden className="h-8 w-8 text-teal-700" />
          <h2 className="text-2xl font-semibold">{t("home.letters")}</h2>
          <p className="flex-1 text-muted">{t("home.lettersDesc")}</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/learn/letters" className={buttonVariants({ variant: "outline" })}>{t("nav.learn")}</Link>
            <Link to="/practice/letters" className={buttonVariants()}>{t("home.start")}</Link>
          </div>
        </Card>
        {data?.ncEnabled && (
          <Card className="flex flex-col gap-3">
            <MessageSquare aria-hidden className="h-8 w-8 text-teal-700" />
            <h2 className="text-2xl font-semibold">{t("home.words")}</h2>
            <NcBadge />
            <p className="flex-1 text-muted">{t("home.wordsDesc")}</p>
            <p className="text-sm text-muted">{t("home.laptop")}</p>
            <Link to="/practice/words" className={buttonVariants()}>{t("home.start")}</Link>
          </Card>
        )}
        <Card className="flex flex-col gap-3">
          <BookOpen aria-hidden className="h-8 w-8 text-teal-700" />
          <h2 className="text-2xl font-semibold">{t("home.dictionary")}</h2>
          <p className="flex-1 text-muted">{t("home.dictionaryDesc")}</p>
          <Link to="/dictionary" className={buttonVariants({ variant: "outline" })}>{t("nav.dictionary")}</Link>
        </Card>
      </div>
      <p className="max-w-3xl text-sm text-muted">{t("home.deafNote")}</p>
    </div>
  );
}
