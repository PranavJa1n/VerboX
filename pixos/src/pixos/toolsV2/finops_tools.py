from pixos.services.finops_service import check_department_budget
from langchain.tools import tool
from pydantic import BaseModel, Field
from verbox import guard, trace

class DepartmentBudgetInput(BaseModel):
    department: str = Field(
        description="The exact name of the department to check budget for"
    )

@tool(args_schema=DepartmentBudgetInput)
@guard(agent_id="finops_agent", cacheable=True)
@trace(agent_id="finops_agent", cacheable=True)
def check_department_budget_tool(department : str) -> bool:
    """
    Check wether current spend is within the allowed monthly budget limit.
    
    Args:
        department (str): The name of department to check buget for.
    
    Returns:
        bool: True if current_spend is stritly less than monthly_limit else False.
    """
    return check_department_budget(department)