import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, ArrowLeft, MapPin, Target, Eye } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';

const AboutCompanyPage = () => {
  const navigate = useNavigate();

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100 border border-amber-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-amber-600 shrink-0">
              <Info size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">ABOUT RIGHT MOVE</h1>
              <p className="text-sm font-medium text-amber-800 mt-0.5">
                RIGHT MOVE – Connecting Right Talent to Right Opportunities.
              </p>
            </div>
          </div>
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/home')}>
            Back
          </Button>
        </div>

        {/* Main About Card */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 text-sm text-slate-700 leading-relaxed">
          <p>
            RIGHT MOVE, founded in 2008, is a leading recruitment and talent acquisition company headquartered in Pune, Maharashtra, providing comprehensive hiring and workforce solutions to organizations across India. With over 18 years of industry experience and a strong team of 100+ experienced recruiters, we specialize in identifying, sourcing and placing the right talent across diverse industries and functional domains.
          </p>
          <p>
            Our services include Recruitment &amp; Talent Acquisition, Recruitment Process Outsourcing (RPO), Staff Augmentation and Payroll Outsourcing, catering to permanent, bulk, lateral, leadership and specialized hiring requirements. We have extensive recruitment expertise across industries such as Telecom, Banking, Financial Services &amp; Insurance (BFSI), Retail, Pharmaceuticals, E-commerce, Finance &amp; Accounts, IT and Emerging Technologies. Our technical and functional hiring capabilities cover specialized skill sets including Robotics, Artificial Intelligence (AI), Machine Learning (ML), Data Analytics, Automation, Big Data and Internet of Things (IoT).
          </p>
          <p>
            Through dedicated recruitment teams aligned with specific client accounts, we develop a thorough understanding of business objectives, organizational culture, hiring processes and talent requirements, enabling us to deliver customized recruitment solutions with a focus on quality, efficiency and timely delivery. Our vision is to become India&apos;s most trusted staffing partner, renowned for agility, accountability and human-centric solutions, while our mission is to empower organizations through reliable workforce solutions, helping them adapt, grow and lead in competitive markets. We believe that successful organizations are built by the right people, and we are committed to connecting talented professionals with the right opportunities while helping businesses build strong and capable teams.
          </p>
        </div>

        {/* Office Locations */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <MapPin size={18} className="text-blue-600" />
            Office Locations
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Our head office is located at T313- Ashoka Mall, Next to Ranka Jewellers, Bund Garden Road, Pune, Maharashtra. Our another branch office is located at Landmark Building, 4th Floor, Above HDFC Bank Branch, Opposite Shoppers Orbit Mall, Vishrantwadi, Pune, Maharashtra.
          </p>
        </div>

        {/* Mission & Vision */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <Target size={18} className="text-emerald-600" />
              Our Mission
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              To empower organizations through reliable workforce solutions, helping them adapt, grow and lead in competitive markets.
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <Eye size={18} className="text-purple-600" />
              Our Vision
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              To become India’s most trusted staffing partner—renowned for agility, accountability and human-centric solutions.
            </p>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

export default AboutCompanyPage;
