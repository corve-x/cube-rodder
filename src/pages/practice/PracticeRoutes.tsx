import { useRoute } from "../../ui/hooks";
import { CaseLibrary } from "./CaseLibrary";
import { CasePage } from "./CasePage";
import { DrillPage } from "./DrillPage";
import { PracticeHome } from "./PracticeHome";
import { StagePage } from "./StagePage";

export default function PracticeRoutes() {
  const { parts, query } = useRoute();
  const [, section, arg] = parts;
  if (section === "cross" || section === "f2l")
    return <StagePage key={section} stage={section} />;
  if (section === "oll" || section === "pll")
    return <CaseLibrary key={section} kind={section} />;
  if (section === "case" && arg) return <CasePage key={arg} id={arg} />;
  if (section === "drill" && (arg === "oll" || arg === "pll"))
    return (
      <DrillPage
        key={arg + query.toString()}
        kind={arg}
        misses={query.has("misses")}
      />
    );
  return <PracticeHome />;
}
