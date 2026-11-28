const Project = require('../models/Project');
const Property = require('../models/Property');
const Advertisement = require('../models/Advertisement');


exports.getHomeAds = async (req, res) => {
  try {
    const { pincode } = req.query;
    const now = new Date();

  
    const baseFilter = {
      status: 'active',
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now }
    };

    if (pincode) {
      baseFilter.pinCodes = { $in: [pincode] };
    }

   
    const upcomingProjects = await Advertisement.find({ 
      ...baseFilter, 
      adType: 'upcoming_project' 
    }).populate('project', 'title location.city location.landmark photos');

    
    const formatData = (arr) => arr.map(ad => ({
      _id: ad._id,
      image: ad.image || ad.project?.photos?.[0] || 'https://via.placeholder.com/400',
      title: ad.project?.title || 'Upcoming Project',
      project: ad.project, 
    }));

    res.status(200).json({
      success: true,
      data: {
        upcomingProjects: formatData(upcomingProjects.filter(ad => ad.project !== null)),
        sellAds: [],
        rentAds: [],
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.markProjectAsPending = async (req, res) => {
  try {
    const { projectId } = req.body;

    
    const project = await Project.findByIdAndUpdate(
      projectId,
      { status: 'pending' }, 
      { new: true }
    );

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

   
   const ad = await Advertisement.create({
  adType: 'upcoming_project',
  colonizer: req.user._id, 
  project: projectId,      
  location: project.location || {}, 
  pinCodes: project.pincodes || [], 
  image: project.photos?.[0] || 'https://via.placeholder.com/400', 
  link: `/project/${projectId}`, 
  status: 'pending',       
  isActive: false,
});

    res.status(200).json({ success: true, data: ad });
  } catch (err) {
    console.error("Mark Pending Error:", err); 
    res.status(500).json({ success: false, message: err.message });
  }
};



exports.createUpcomingProjectAd = async (req, res) => {
  try {
    const { projectId, pincodes, location } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    
    const ad = await Advertisement.create({
      adType: 'upcoming_project',
      colonizer: req.user._id,
      project: projectId,
      location: location,
      pinCodes: pincodes,
      image: project.photos?.[0] || '',
      status: 'pending', 
      isActive: false,
    });

   
    await Project.findByIdAndUpdate(projectId, {
      status: 'pending', 
    });

    res.status(200).json({ success: true, data: ad });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};