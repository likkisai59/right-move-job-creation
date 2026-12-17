import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';

const POLICIES = [
  {
    title: '1. ID CARD & HELMET POLICY',
    points: [
      'All employees must wear their company ID cards within office premises.',
      'Employees travelling by two-wheelers must wear helmets for their personal safety.',
      'ID cards must not be shared or misused.',
    ],
  },
  {
    title: '2. WORKING HOURS & ATTENDANCE POLICY',
    points: [
      'Employees are required to complete 9 working hours daily as per company guidelines.',
      'Employees must maintain regular attendance and punctuality.',
      'Attendance must be recorded through the designated biometric system.',
      'Any attendance discrepancies must be reported to HR.',
    ],
  },
  {
    title: '3. CYBER SECURITY AWARENESS POLICY',
    points: [
      'Employees must remain alert to cyber threats and fraudulent activities.',
      'Avoid opening suspicious emails, links or attachments.',
      'Company login credentials and passwords must not be shared.',
      'Any suspected security breach must be reported to the IT team immediately.',
    ],
  },
  {
    title: '4. CONFIDENTIALITY & DATA PROTECTION POLICY',
    points: [
      'Employees must maintain strict confidentiality of all company-related information. Unauthorized access, sharing, disclosure or misuse of confidential information is strictly prohibited.',
    ],
    subsections: [
      {
        subtitle: '4.1 Confidential Information (Data)',
        points: [
          'Employee records, candidate databases, business information, internal reports and company documents must be protected.',
          'Confidential data must not be copied, transferred or shared without authorization.',
        ],
      },
      {
        subtitle: '4.2 Confidential Information (Compensation)',
        points: [
          'Employee salaries, compensation structures, incentives, payroll details and other financial information are confidential.',
          'Such information must not be disclosed to unauthorized individuals.',
        ],
      },
      {
        subtitle: '4.3 Confidential Information (Clients)',
        points: [
          'Client details, business agreements, hiring requirements, contact information and client-related communications must remain confidential.',
          'Client information must not be shared with unauthorized persons or external parties.',
        ],
      },
    ],
  },
  {
    title: '5. NON-DISCRIMINATION POLICY',
    points: [
      'RIGHT MOVE promotes an inclusive and respectful workplace.',
      'Discrimination based on race, religion, caste, gender, age, disability, marital status or sexual orientation is not permitted.',
      'All employees must be treated fairly and equally.',
    ],
  },
  {
    title: '6. DRESS CODE & PROFESSIONAL APPEARANCE',
    points: [
      'Employees are expected to maintain a neat and professional appearance.',
      'Inappropriate or revealing clothing, including short clothes and torn or distressed jeans, is not permitted.',
      "Employees must follow the organization's dress code guidelines.",
    ],
  },
  {
    title: '7. WORKPLACE BEHAVIOUR & CODE OF CONDUCT',
    points: [
      'Employees must maintain respectful and professional behaviour with colleagues, managers, clients and visitors.',
      'Misconduct, bullying, harassment, abusive language or disruptive behaviour will not be tolerated.',
      'Employees are expected to maintain workplace discipline and professional ethics.',
    ],
  },
  {
    title: '8. IT ASSET & COMPANY PROPERTY POLICY',
    points: [
      'Company assets, including laptops, desktops, keyboards, mouse, headphones and chargers, must be handled responsibly.',
      'Employees must avoid physical damage, mishandling or unauthorized modification of company assets.',
      'Food and liquids must be kept away from IT equipment.',
      'Installation of unauthorized software is prohibited.',
      'Any loss, damage or technical issue must be reported to the IT/Admin team immediately.',
    ],
  },
  {
    title: '9. PUNCTUALITY & BREAK MANAGEMENT POLICY',
    points: [
      'Employees must adhere to designated break timings.',
      'Extended or unauthorized breaks should be avoided.',
      'Employees are expected to return to their workstations on time after breaks.',
    ],
  },
  {
    title: '10. POSH POLICY (PREVENTION OF SEXUAL HARASSMENT)',
    points: [
      'RIGHT MOVE is committed to maintaining a safe workplace free from sexual harassment.',
      'Every employee has the right to work in a respectful and harassment-free environment.',
      'Any incident or concern related to sexual harassment can be reported to the Internal Complaints Committee (ICC).',
      'Complaints can be submitted through the official POSH email address: posh@rightmoveconsultants.com',
      'All complaints will be handled confidentially and addressed in accordance with the applicable POSH procedure.',
    ],
  },
  {
    title: '11. GRIEVANCE & CONCERN REPORTING POLICY',
    points: [
      'Employees can approach HR for workplace concerns, grievances or assistance.',
      'Concerns related to workplace behaviour, management, policies or employee matters should be reported through the appropriate channel.',
      'Employees are encouraged to raise genuine concerns without fear of retaliation.',
      'All grievances will be reviewed and addressed through the appropriate process.',
    ],
  },
  {
    title: '12. USE OF COMPANY RESOURCES',
    points: [
      'Company resources, systems, internet access and official communication channels must be used responsibly.',
      'Employees must avoid unauthorized personal or commercial use of company resources.',
      'Company property must be returned as per the applicable exit and asset clearance process.',
    ],
  },
  {
    title: '13. POLICY COMPLIANCE',
    points: [
      'All employees are responsible for understanding and following company policies.',
      'Any policy violation may be reviewed by HR and management.',
      'Appropriate action may be taken depending on the nature and severity of the violation, in accordance with company rules and applicable laws.',
    ],
  },
];

const HRPoliciesPage = () => {
  const navigate = useNavigate();

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-100 border border-purple-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-purple-600 shrink-0">
              <ShieldCheck size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Right Move Policies and NDA</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                COMPANY POLICIES &amp; GUIDELINES — These policies are established to maintain a professional, safe, respectful and productive working environment.
              </p>
            </div>
          </div>
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/home')}>
            Back
          </Button>
        </div>

        {/* Policies List */}
        <div className="grid grid-cols-1 gap-4">
          {POLICIES.map((pol) => (
            <div key={pol.title} className="bg-white rounded-xl border border-gray-200 p-5 space-y-2.5">
              <h2 className="text-sm font-bold text-slate-900">{pol.title}</h2>
              <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600">
                {pol.points.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
              {pol.subsections && (
                <div className="pl-3 pt-2 space-y-3 border-l-2 border-purple-100">
                  {pol.subsections.map((sub) => (
                    <div key={sub.subtitle}>
                      <h3 className="text-xs font-bold text-slate-800">{sub.subtitle}</h3>
                      <ul className="list-disc pl-5 mt-1 space-y-1 text-sm text-slate-600">
                        {sub.points.map((pt, j) => (
                          <li key={j}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </PageContainer>
  );
};

export default HRPoliciesPage;
