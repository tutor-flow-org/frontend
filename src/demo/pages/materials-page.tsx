import { getStudentDetails, getSchedule, markMaterialOpened } from "../data";
import { useStudents } from "../data/use-students";
import { demoStudentId } from "../fixtures/student";
import { MaterialsView } from "../../features/learning/ui/learn/materials-view";

/** STUDENT-MATERIALS-UI-1/2: материалы текущего ученика, прежняя отметка открытия. */
export function MaterialsPage() {
  useStudents();
  const { materials } = getStudentDetails(demoStudentId);
  return (
    <MaterialsView
      materials={materials}
      onOpen={(id) => markMaterialOpened(id, getSchedule().today)}
    />
  );
}
